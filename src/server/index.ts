/**
 * lp-sdk/server: the client for server code (route handlers, server
 * components, server actions, scripts). The only entry that reads the SECRET
 * key from the environment.
 *
 *   import { createSiteClient } from "lp-sdk/server";
 *   const lps = createSiteClient(); // reads LPS_SITE_KEY, LPS_API_URL
 *
 * Bundlers building for a browser resolve this entry to ./browser.js, which
 * throws on load, so a secret key can't be dragged into a client bundle.
 */

import { SiteClient } from "../client.js";
import { DEFAULT_API_BASE, ENV } from "../core/config.js";
import { isBrowser, readEnv } from "../core/env.js";
import type { SiteClientOptions } from "../types.js";

export const SERVER_IN_BROWSER_MESSAGE =
  "lp-sdk/server was loaded in a browser. It carries the SECRET site key: import it only from server code " +
  "(route handlers, server components, server actions). In the browser use `lp-sdk` with the PUBLIC key.";

if (isBrowser()) {
  throw new Error(SERVER_IN_BROWSER_MESSAGE);
}

/**
 * A SiteClient for server code. The key is `options.key`, else LPS_SITE_KEY
 * (never a NEXT_PUBLIC_* name); the host is `options.baseURL`, else
 * LPS_API_URL, else https://api.localplugseo.com. Same as localplugseo-sdk.
 */
export function createSiteClient(options: SiteClientOptions = {}): SiteClient {
  if (isBrowser()) throw new Error(SERVER_IN_BROWSER_MESSAGE);
  const key = (typeof options.key === "string" && options.key.trim()) || readEnv(ENV.secretKey);
  if (!key) {
    throw new Error("lp-sdk/server: no site key. Set LPS_SITE_KEY (NOT NEXT_PUBLIC_*) or pass { key }.");
  }
  return new SiteClient({
    ...options,
    key,
    baseURL: options.baseURL || readEnv(ENV.apiUrl) || DEFAULT_API_BASE,
  });
}

export { SiteClient };
export { PLATFORM_SLUG, PLATFORM_NAME, DEFAULT_API_BASE, ENV } from "../core/config.js";
export { isSecretKey, isPublicKey, maskKey, parseSiteKey } from "../core/keys.js";
export { LPS_CACHE_TAG } from "../client.js";
export type * from "../types.js";
export default createSiteClient;
