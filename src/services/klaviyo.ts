/**
 * Klaviyo: one account PER SITE, driven from the site itself. Ported from
 * localplugseo-sdk unchanged in behaviour.
 *
 * These are Klaviyo's browser-safe `/client/*` endpoints, which authenticate
 * with the PUBLIC company id. Nothing here can read a list, only add to it.
 * Every event carries a `unique_id`, so a repeat call is a no-op in Klaviyo.
 */
import type { GiveawayCard, KlaviyoConfig, KlaviyoPerson } from "../types.js";
import type { SiteTransport } from "./_shared.js";

const KLAVIYO_API = "https://a.klaviyo.com/client";
const REVISION = "2025-01-15";

/** The metrics the flows trigger on. Names must match Klaviyo exactly. */
export const KLAVIYO_EVENTS = {
  ENTERED: "Giveaway Entered",
  SUBSCRIBED: "Subscriber Created",
  WON: "Giveaway Won",
} as const;

export interface KlaviyoHost extends SiteTransport {
  _fetchImpl?: typeof fetch;
}

export class KlaviyoModule {
  publicKey: string;
  listId: string;
  private _loading: Promise<KlaviyoModule> | null = null;

  constructor(private readonly client: KlaviyoHost, config: KlaviyoConfig = {}) {
    this.publicKey = (config.publicKey || "").trim();
    this.listId = (config.listId || "").trim();
  }

  /** False when this site has no Klaviyo account yet: every call no-ops. */
  get configured(): boolean {
    return Boolean(this.publicKey);
  }

  configure({ publicKey, listId }: KlaviyoConfig = {}): KlaviyoModule {
    if (publicKey !== undefined) this.publicKey = (publicKey || "").trim();
    if (listId !== undefined) this.listId = (listId || "").trim();
    return this;
  }

  /** Fetch this site's account from the platform (GET /v1/site/klaviyo). Never throws. */
  async load(): Promise<KlaviyoModule> {
    if (this.publicKey) return this;
    if (!this._loading) {
      this._loading = this.client
        ._fetch<{ klaviyo?: { public_key?: string; list_id?: string } }>("/v1/site/klaviyo", { live: true })
        .then((res) => {
          const cfg = res?.klaviyo || {};
          if (cfg.public_key) this.publicKey = String(cfg.public_key).trim();
          if (cfg.list_id && !this.listId) this.listId = String(cfg.list_id).trim();
          return this;
        })
        .catch(() => {
          this._loading = null;
          return this;
        });
    }
    return this._loading;
  }

  private async _post(path: string, body: unknown): Promise<boolean> {
    if (!this.configured) return false;
    const doFetch = this.client._fetchImpl || fetch;
    const res = await doFetch(`${KLAVIYO_API}${path}?company_id=${encodeURIComponent(this.publicKey)}`, {
      method: "POST",
      headers: { "content-type": "application/json", revision: REVISION },
      body: JSON.stringify(body),
      keepalive: true,
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      const error: Error & { status?: number } = new Error(
        `Klaviyo ${path} failed (${res.status})${detail ? `: ${detail.slice(0, 300)}` : ""}`
      );
      error.status = res.status;
      throw error;
    }
    return true;
  }

  /** Create/update the profile with every field the form collected. Empty values are dropped. */
  async identify(person: KlaviyoPerson): Promise<boolean> {
    const properties: Record<string, unknown> = {};
    const set = (key: string, value: unknown) => {
      if (value !== undefined && value !== null && value !== "") properties[key] = value;
    };
    set("date_of_birth", person.date_of_birth);
    set("brand", person.brand);
    set("site", person.site);
    set("utm_source", person.utm_source);
    set("utm_medium", person.utm_medium);
    set("utm_campaign", person.utm_campaign);
    set("utm_content", person.utm_content);
    set("utm_term", person.utm_term);
    if (person.utm_source) properties.signup_source = person.utm_source;
    if (person.sms_consent !== undefined) properties.sms_consent = Boolean(person.sms_consent);
    Object.assign(properties, person.properties || {});

    return this._post("/profiles/", {
      data: {
        type: "profile",
        attributes: {
          email: person.email,
          ...(person.phone ? { phone_number: person.phone } : {}),
          ...(person.first_name ? { first_name: person.first_name } : {}),
          properties,
        },
      },
    });
  }

  /** Subscribe to the brand's list WITH email marketing consent. No SMS consent is ever sent. */
  async subscribe(person: KlaviyoPerson, { listId = this.listId, source = "Giveaway entry" }: { listId?: string; source?: string } = {}): Promise<boolean> {
    if (!listId) return false;
    const profileAttributes: Record<string, unknown> = {
      email: person.email,
      subscriptions: { email: { marketing: { consent: "SUBSCRIBED" } } },
    };
    if (person.first_name) profileAttributes.first_name = person.first_name;
    if (person.phone) profileAttributes.phone_number = person.phone;

    return this._post("/subscriptions/", {
      data: {
        type: "subscription",
        attributes: {
          custom_source: source,
          profile: { data: { type: "profile", attributes: profileAttributes } },
        },
        relationships: { list: { data: { type: "list", id: listId } } },
      },
    });
  }

  /** Fire one event. `uniqueId` makes a repeat call a no-op in Klaviyo. */
  async track(
    metric: string,
    email: string,
    properties: Record<string, unknown> = {},
    { uniqueId = "", at = "" }: { uniqueId?: string; at?: string } = {}
  ): Promise<boolean> {
    const attributes: Record<string, unknown> = {
      properties,
      metric: { data: { type: "metric", attributes: { name: metric } } },
      profile: { data: { type: "profile", attributes: { email } } },
    };
    if (uniqueId) attributes.unique_id = uniqueId;
    if (at) attributes.time = at;
    return this._post("/events/", { data: { type: "event", attributes } });
  }

  /** Profile -> list -> triggers, for one successful entry. Never throws into the page. */
  async entered(
    person: KlaviyoPerson,
    giveaway: Partial<GiveawayCard> & { id: string },
    options: { listId?: string; source?: string } = {}
  ): Promise<{ ok: boolean; skipped?: boolean; errors?: string[] }> {
    if (!person?.email) return { ok: false, skipped: true };
    await this.load();
    if (!this.configured) return { ok: false, skipped: true };

    const errors: string[] = [];
    const attempt = async (label: string, fn: () => Promise<unknown>) => {
      try {
        await fn();
      } catch (err: any) {
        errors.push(`${label}: ${err?.message}`);
      }
    };

    const shared = {
      brand_name: person.brand || "",
      domain: person.site || "",
      first_name: person.first_name || "",
    };

    await attempt("profile", () => this.identify(person));
    await attempt("subscribe", () => this.subscribe(person, options));
    await attempt("subscriber-created", () =>
      this.track(
        KLAVIYO_EVENTS.SUBSCRIBED,
        person.email,
        {
          ...shared,
          announce_at: giveaway?.announce_at_human || "",
          sms_consent: Boolean(person.sms_consent),
          signup_source: person.utm_source || "site",
          utm_content: person.utm_content || "",
        },
        { uniqueId: `subscriber:${person.email.toLowerCase()}` }
      )
    );
    if (giveaway?.id) {
      await attempt("giveaway-entered", () =>
        this.track(
          KLAVIYO_EVENTS.ENTERED,
          person.email,
          {
            ...shared,
            prize_title: giveaway.prize_title || "",
            prize_description: giveaway.prize_description || "",
            prize_image_url: giveaway.prize_image_url || "",
            closes_at: giveaway.closes_at_human || "",
            announce_at: giveaway.announce_at_human || "",
            entry_url: person.site ? `https://${person.site}/deals-and-giveaways` : "",
            giveaway_id: giveaway.id,
          },
          { uniqueId: `entered:${giveaway.id}:${person.email.toLowerCase()}` }
        )
      );
    }

    if (errors.length && typeof console !== "undefined") {
      console.warn("[lp-sdk] Klaviyo:", errors.join(" | "));
    }
    return { ok: errors.length === 0, errors };
  }
}
