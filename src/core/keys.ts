/**
 * Site key parsing and the browser guard.
 *
 * Accepted shapes:
 *
 *   lps-site-<public|secret>-key-<live|test>-<random>   current LocalPlug SEO site keys
 *   dfd-site-<public|secret>-key-<live|test>-<random>   older keys, still accepted by the API
 *   lps_pk_<random> / lps_sk_<random>                   short form (optional live_/test_ after the prefix)
 *
 * A PUBLIC (publishable) key is the only kind allowed in browser code. A
 * SECRET key belongs to server code; the browser build and any browser runtime
 * refuse it. Nothing in this module ever prints a key.
 */

export type SiteKeyKind = "public" | "secret";
export type SiteKeyEnvironment = "live" | "test";

export interface ParsedSiteKey {
  kind: SiteKeyKind;
  environment: SiteKeyEnvironment;
}

const LONG_FORM = /^(?:lps|dfd)-site-(public|secret)-key-(live|test)-[A-Za-z0-9_-]{20,}$/;
const SHORT_FORM = /^lps_(pk|sk)_(?:(live|test)_)?[A-Za-z0-9_-]{16,}$/;

/** The key's kind and environment, or null when it is not a site key. */
export function parseSiteKey(key: unknown): ParsedSiteKey | null {
  if (typeof key !== "string") return null;
  const k = key.trim();
  const long = LONG_FORM.exec(k);
  if (long) return { kind: long[1] as SiteKeyKind, environment: long[2] as SiteKeyEnvironment };
  const short = SHORT_FORM.exec(k);
  if (short) {
    return {
      kind: short[1] === "sk" ? "secret" : "public",
      environment: (short[2] as SiteKeyEnvironment) || "live",
    };
  }
  return null;
}

/** Prefixes that mark a secret site key, whatever comes after them. */
const SECRET_PREFIXES = ["lps-site-secret-key-", "dfd-site-secret-key-", "lps_sk_"];

/** True for anything that looks like a secret site key (even a malformed one). */
export function isSecretKey(key: unknown): boolean {
  return typeof key === "string" && SECRET_PREFIXES.some((p) => key.trim().startsWith(p));
}

export function isPublicKey(key: unknown): boolean {
  return parseSiteKey(key)?.kind === "public";
}

/**
 * A key reduced to something safe to show: its kind and environment, never
 * any of its characters. "secret site key (live)".
 */
export function maskKey(key: unknown): string {
  const parsed = parseSiteKey(key);
  if (parsed) return `${parsed.kind} site key (${parsed.environment})`;
  if (isSecretKey(key)) return "secret site key (malformed)";
  return typeof key === "string" && key ? "unrecognised key" : "no key";
}

/** Set by the `browser` export condition build (dist/browser.js). */
let browserBuild = false;

/** @internal Called once by the browser entry. */
export function markBrowserBuild(): void {
  browserBuild = true;
}

/** @internal True when this copy of the SDK was resolved through the browser condition. */
export function isBrowserBuild(): boolean {
  return browserBuild;
}

export const SECRET_IN_BROWSER_MESSAGE =
  "lp-sdk: a SECRET site key reached browser code.\n\n" +
  "Secret keys (lps-site-secret-key-..., lps_sk_...) are for server code only: route handlers, " +
  "server components, server actions, or `lp-sdk/server`.\n" +
  "In the browser use the site's PUBLIC key (lps-site-public-key-..., lps_pk_...) with an allowed origin.\n\n" +
  "If this key has been shipped to visitors, revoke it now: LocalPlug SEO dashboard > Websites > your site > API keys.";

/**
 * Throws when a secret key would end up in browser code: the browser build,
 * a browser runtime, or a NEXT_PUBLIC_* variable (inlined into the bundle).
 */
export function assertKeyAllowedHere(key: string, inBrowser: boolean): void {
  if (isSecretKey(key) && (inBrowser || browserBuild)) {
    throw new Error(SECRET_IN_BROWSER_MESSAGE);
  }
  // A secret key handed to NEXT_PUBLIC_* is the same leak, one build step later.
  try {
    if (typeof process !== "undefined" && process.env) {
      for (const [name, value] of Object.entries(process.env)) {
        if (name.startsWith("NEXT_PUBLIC_") && isSecretKey(value)) {
          throw new Error(
            `lp-sdk: a secret site key is in ${name}.\n` +
              "NEXT_PUBLIC_ variables are inlined into the browser bundle. Move it to LPS_SITE_KEY " +
              "(no NEXT_PUBLIC_ prefix), read it only in server code, and revoke the exposed key."
          );
        }
      }
    }
  } catch (err) {
    if (err instanceof Error && err.message.startsWith("lp-sdk:")) throw err;
  }
}
