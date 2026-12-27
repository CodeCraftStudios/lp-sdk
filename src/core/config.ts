/**
 * Hosts and environment names.
 *
 * The default API host is exactly the one localplugseo-sdk used, so switching
 * a site from `localplug-sdk` to `lp-sdk` changes nothing about where it talks.
 * Override it with `baseURL`, or with the same env names the old SDK and its
 * sites used.
 */

import { readEnv } from "./env.js";

/** The LocalPlug SEO site API. Unchanged from localplugseo-sdk. */
export const DEFAULT_API_BASE = "https://api.localplugseo.com";

/** The LocalPlug SEO asset CDN (documentation only; URLs arrive absolute). */
export const CDN_BASE = "https://cdn.localplugseo.com";

/** The platform this SDK will ever speak for. */
export const PLATFORM_SLUG = "dispensary-local-seo" as const;
export const PLATFORM_NAME = "LocalPlug SEO" as const;
/** Slugs that are LocalPlug SEO (the legacy one above, and the standalone API's own). */
export const PAIRED_SLUGS: readonly string[] = [PLATFORM_SLUG, "localplugseo"];

/** Env names, in the order they are read. */
export const ENV = {
  /** Server-only: the SECRET site key. Read by `lp-sdk/server` and the CLI only. */
  secretKey: "LPS_SITE_KEY",
  /** Browser-safe: the PUBLIC site key. */
  publicKey: "NEXT_PUBLIC_LPS_SITE_KEY",
  /** Server: API host override. */
  apiUrl: "LPS_API_URL",
  /** Browser: API host override. */
  publicApiUrl: "NEXT_PUBLIC_LPS_API_URL",
} as const;

/**
 * Next.js inlines NEXT_PUBLIC_* only when written literally, so each public
 * name is read here explicitly.
 */
export function publicEnvKey(): string | undefined {
  try {
    const v = typeof process !== "undefined" ? process.env.NEXT_PUBLIC_LPS_SITE_KEY : undefined;
    return v && v.trim() ? v.trim() : undefined;
  } catch {
    return undefined;
  }
}

export function publicEnvApiUrl(): string | undefined {
  try {
    const v = typeof process !== "undefined" ? process.env.NEXT_PUBLIC_LPS_API_URL : undefined;
    return v && v.trim() ? v.trim() : undefined;
  } catch {
    return undefined;
  }
}

export function publicEnvAssetPrefix(): string {
  try {
    const v = typeof process !== "undefined" ? process.env.NEXT_PUBLIC_ASSET_PREFIX : undefined;
    return v && v.trim() ? v.trim() : "";
  } catch {
    return "";
  }
}

const stripSlash = (url: string): string => url.replace(/\/+$/, "");

/**
 * The API base: `baseURL` option, else NEXT_PUBLIC_LPS_API_URL, else (server
 * only) LPS_API_URL, else https://api.localplugseo.com.
 */
export function resolveApiBase(baseURL?: string | null, options: { server?: boolean } = {}): string {
  if (typeof baseURL === "string" && baseURL.trim()) return stripSlash(baseURL.trim());
  const fromPublic = publicEnvApiUrl();
  if (fromPublic) return stripSlash(fromPublic);
  if (options.server) {
    const fromServer = readEnv(ENV.apiUrl);
    if (fromServer) return stripSlash(fromServer);
  }
  return DEFAULT_API_BASE;
}
