import { vi } from "vitest";

/** Obvious placeholders: never real keys. */
export const PUBLIC_KEY = "lps-site-public-key-test-PLACEHOLDER0000000000";
export const SECRET_KEY = "lps-site-secret-key-test-PLACEHOLDER0000000000";
export const SHORT_PUBLIC_KEY = "lps_pk_test_PLACEHOLDER000000";
export const SHORT_SECRET_KEY = "lps_sk_test_PLACEHOLDER000000";
export const LEGACY_PUBLIC_KEY = "dfd-site-public-key-live-PLACEHOLDER0000000000";

export const WHOAMI = {
  site: { id: "site_1", name: "Example Smoke Shop", domain: "example.test" },
  customer: null,
  platform: { slug: "dispensary-local-seo", name: "LocalPlug SEO" },
  key: { kind: "public", environment: "test" },
  modules: ["content"],
};

export interface Call {
  url: string;
  init: RequestInit & { next?: { revalidate: number; tags: string[] } };
}

type Responder = (call: Call) => Response | Promise<Response>;

export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });
}

/**
 * A mocked fetch: whoami answers the pairing check, everything else goes to
 * `respond`. Records every call. No network.
 */
export function mockFetch(respond: Responder = () => json({})) {
  const calls: Call[] = [];
  const fn = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const call = { url: String(input), init: init as Call["init"] };
    calls.push(call);
    if (call.url.endsWith("/v1/site/whoami")) return json(WHOAMI);
    return respond(call);
  });
  return { fetch: fn as unknown as typeof fetch, calls };
}
