/**
 * What a browser bundle gets for lp-sdk/server (the "browser" export
 * condition): nothing that works. Loading it throws, so a client component
 * that imports the secret-key client fails at once and loudly.
 */

const MESSAGE =
  "lp-sdk/server was bundled for a browser. It is server-only: import it from route handlers, server " +
  "components and server actions, and use `lp-sdk` with the PUBLIC key in client components.";

function refuse(): never {
  throw new Error(MESSAGE);
}

export const SERVER_IN_BROWSER_MESSAGE = MESSAGE;
export const createSiteClient = refuse;
export const SiteClient = refuse as unknown as new (...args: unknown[]) => never;
export const isSecretKey = refuse;
export const isPublicKey = refuse;
export const maskKey = refuse;
export const parseSiteKey = refuse;
export const PLATFORM_SLUG = "dispensary-local-seo";
export const PLATFORM_NAME = "LocalPlug SEO";
export const DEFAULT_API_BASE = "https://api.localplugseo.com";
export const LPS_CACHE_TAG = "localplugseo";
export const ENV = {} as Record<string, string>;
export default refuse;

refuse();
