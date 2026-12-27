/**
 * SiteClient: the LocalPlug SEO site API client (/v1/site/*).
 *
 * Same constructor, same modules, same request semantics as localplugseo-sdk,
 * so a site switches by changing the import name:
 *
 *   import { SiteClient } from "lp-sdk";
 *   const lps = new SiteClient({ key: process.env.NEXT_PUBLIC_LPS_SITE_KEY });
 *   const { content } = await lps.content.list({ section: "home" });
 *
 * It is PAIRED to the LocalPlug SEO platform: the first call checks the key's
 * platform via whoami and refuses another platform's keys.
 */

import { PAIRED_SLUGS, PLATFORM_NAME, PLATFORM_SLUG, publicEnvKey, resolveApiBase } from "./core/config.js";
import { isBrowser, isProduction } from "./core/env.js";
import { ERROR_HINTS, SiteApiError } from "./core/errors.js";
import { assertKeyAllowedHere, parseSiteKey, type SiteKeyEnvironment, type SiteKeyKind } from "./core/keys.js";
import { CategoriesModule } from "./services/categories.js";
import { ContentModule } from "./services/content.js";
import { CustomersModule } from "./services/customers.js";
import { FilesModule } from "./services/files.js";
import { FormsModule } from "./services/forms.js";
import { DealsModule, GiveawaysModule } from "./services/giveaways.js";
import { InsightsModule } from "./services/insights.js";
import { KlaviyoModule } from "./services/klaviyo.js";
import { LeadsModule } from "./services/leads.js";
import { LocationsModule } from "./services/locations.js";
import { ProductsModule } from "./services/products.js";
import type { RequestOptions, SiteClientOptions, SiteWhoami } from "./types.js";

/** The API allows 30 requests a minute per key; a 429 GET waits the window out. */
export const RATE_LIMIT_WINDOW_MS = 61_000;
export const RATE_LIMIT_ATTEMPTS = 4;
/** Next.js Data Cache: seconds a server GET is kept, and the tag every one carries. */
export const CACHE_REVALIDATE_SECONDS = 300;
export const LPS_CACHE_TAG = "localplugseo";

export class SiteClient {
  key: string;
  kind: SiteKeyKind;
  environment: SiteKeyEnvironment;
  baseURL: string;

  leads: LeadsModule;
  customers: CustomersModule;
  categories: CategoriesModule;
  content: ContentModule;
  files: FilesModule;
  forms: FormsModule;
  insights: InsightsModule;
  products: ProductsModule;
  locations: LocationsModule;
  giveaways: GiveawaysModule;
  deals: DealsModule;
  klaviyo: KlaviyoModule;

  /** @internal */ _fetchImpl?: typeof fetch;
  /** @internal */ _pairing: Promise<SiteWhoami> | null = null;
  private readonly _attempts: number;
  private readonly _windowMs: number;

  constructor(options: SiteClientOptions = {}) {
    const key = (typeof options.key === "string" && options.key.trim()) || publicEnvKey() || "";
    if (!key) {
      throw new Error(
        "lp-sdk: a site key is required. Pass { key } or set NEXT_PUBLIC_LPS_SITE_KEY (public key). " +
          "Get one from your LocalPlug SEO dashboard > Websites > your site > API keys."
      );
    }
    // The guard runs before validation so a malformed secret key is refused too.
    assertKeyAllowedHere(key, isBrowser());

    const parsed = parseSiteKey(key);
    if (!parsed) {
      throw new Error(
        "lp-sdk: invalid site key.\n\n" +
          "Expected lps-site-<public|secret>-key-<live|test>-<random> (older dfd-site-... keys still work), " +
          "or lps_pk_... / lps_sk_....\n" +
          "This is NOT a dfd-platform-* or lpsk_ key: those belong to the dashboard, never to a website."
      );
    }

    this.key = key;
    this.kind = parsed.kind;
    this.environment = parsed.environment;
    this.baseURL = resolveApiBase(options.baseURL, { server: !isBrowser() });
    this._fetchImpl = options.fetch;
    this._attempts = Math.max(1, Math.floor(options.rateLimit?.attempts ?? RATE_LIMIT_ATTEMPTS));
    this._windowMs = Math.max(0, options.rateLimit?.windowMs ?? RATE_LIMIT_WINDOW_MS);

    this.leads = new LeadsModule(this);
    this.customers = new CustomersModule(this);
    this.categories = new CategoriesModule(this);
    this.content = new ContentModule(this);
    this.files = new FilesModule(this);
    this.forms = new FormsModule(this);
    this.insights = new InsightsModule(this);
    this.products = new ProductsModule(this);
    this.locations = new LocationsModule(this);
    this.giveaways = new GiveawaysModule(this);
    this.deals = new DealsModule(this);
    this.klaviyo = new KlaviyoModule(this, options.klaviyo || {});
  }

  get isServerSide(): boolean {
    return !isBrowser();
  }

  /** Keys never appear in logs, errors or JSON dumps of the client. */
  toJSON(): Record<string, unknown> {
    return { kind: this.kind, environment: this.environment, baseURL: this.baseURL };
  }

  /**
   * The pairing check: the first call verifies the key's platform against
   * LocalPlug SEO. Memoized; a transient failure is not cached.
   */
  async _assertPaired(): Promise<SiteWhoami> {
    if (!this._pairing) {
      const pairing = this._rawFetch<SiteWhoami>("/v1/site/whoami").then((who) => {
        const slug = who?.platform?.slug;
        if (slug && !PAIRED_SLUGS.includes(slug)) {
          this._pairing = null;
          throw new Error(
            `lp-sdk: this key belongs to the '${slug}' platform. lp-sdk is paired to ${PLATFORM_NAME} ` +
              `('${PLATFORM_SLUG}') and will not serve another platform's sites.`
          );
        }
        return who;
      });
      this._pairing = pairing;
      pairing.catch(() => {
        if (this._pairing === pairing) this._pairing = null;
      });
    }
    return this._pairing;
  }

  /**
   * One request, with 429s on GETs waited out (Retry-After, else the window)
   * rather than thrown: a static build that fails a loader prerenders a 404.
   * Writes are never retried. Set `rateLimit: { attempts: 1 }` to opt out.
   */
  async _rawFetch<T = any>(path: string, options: RequestOptions = {}): Promise<T> {
    const method = (options.method || "GET").toUpperCase();
    const attempts = method === "GET" ? this._attempts : 1;
    for (let i = 0; ; i++) {
      try {
        return await this._sendOnce<T>(path, options);
      } catch (err: any) {
        const last = i >= attempts - 1;
        if (last || err?.status !== 429) throw err;
        const wait = err.retryAfterMs || this._windowMs;
        console.warn(
          `[lp-sdk] rate limited on ${path}: waiting ${Math.round(wait / 1000)}s (attempt ${i + 1}/${attempts})`
        );
        await new Promise((resolve) => setTimeout(resolve, wait));
      }
    }
  }

  async _sendOnce<T = any>(path: string, options: RequestOptions = {}): Promise<T> {
    const { live, tags, headers: extraHeaders, ...init } = options;
    const headers: Record<string, string> = {
      "X-Site-Key": this.key,
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...(extraHeaders || {}),
    };

    // Server GETs in a production build use Next's Data Cache (5 minutes,
    // tagged "localplugseo" + the call's tags); `cache: "no-store"` there would
    // turn static pages dynamic. Live reads, writes, dev and browsers: no-store.
    const method = (init.method || "GET").toUpperCase();
    const caching =
      method === "GET" && this.isServerSide && isProduction() && !live
        ? { next: { revalidate: CACHE_REVALIDATE_SECONDS, tags: [LPS_CACHE_TAG, ...(tags || [])] } }
        : { cache: "no-store" as RequestCache };

    const doFetch = this._fetchImpl || globalThis.fetch;
    const response = await doFetch(`${this.baseURL}${path}`, { ...init, headers, ...caching } as RequestInit);

    let payload: any = null;
    try {
      payload = await response.json();
    } catch {
      // Non-JSON body (a proxy error page, usually).
    }

    if (!response.ok) {
      const hint = payload?.error ? ERROR_HINTS[payload.error] : undefined;
      const message = (payload?.message || `Site API error (${response.status})`) + (hint ? `\n→ ${hint}` : "");
      const error = new SiteApiError(message, { status: response.status, code: payload?.error, payload });
      const retryAfter = Number(response.headers?.get?.("retry-after"));
      if (Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, RATE_LIMIT_WINDOW_MS * 2);
      }
      throw error;
    }
    return payload as T;
  }

  /** A paired request: every module goes through this. */
  async _fetch<T = any>(path: string, options: RequestOptions = {}): Promise<T> {
    await this._assertPaired();
    return this._rawFetch<T>(path, options);
  }

  /** The site this key belongs to: site, customer, platform, environment, modules. */
  async whoami(): Promise<SiteWhoami> {
    return this._assertPaired();
  }
}

export default SiteClient;
