import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SiteClient, isSecretKey, isPublicKey, maskKey, parseSiteKey } from "../src/index.js";
import { createSiteClient } from "../src/server/index.js";
import { LEGACY_PUBLIC_KEY, PUBLIC_KEY, SECRET_KEY, SHORT_PUBLIC_KEY, SHORT_SECRET_KEY } from "./helpers.js";

const ENV_NAMES = ["LPS_SITE_KEY", "LPS_API_URL", "NEXT_PUBLIC_LPS_SITE_KEY", "NEXT_PUBLIC_LPS_API_URL", "NEXT_PUBLIC_LEAK"];
let saved: Record<string, string | undefined> = {};
beforeEach(() => {
  saved = Object.fromEntries(ENV_NAMES.map((n) => [n, process.env[n]]));
  for (const n of ENV_NAMES) delete process.env[n];
});
afterEach(() => {
  for (const [n, v] of Object.entries(saved)) {
    if (v === undefined) delete process.env[n];
    else process.env[n] = v;
  }
  vi.resetModules();
});

describe("parseSiteKey", () => {
  it("reads every accepted shape", () => {
    expect(parseSiteKey(PUBLIC_KEY)).toEqual({ kind: "public", environment: "test" });
    expect(parseSiteKey(SECRET_KEY)).toEqual({ kind: "secret", environment: "test" });
    expect(parseSiteKey(LEGACY_PUBLIC_KEY)).toEqual({ kind: "public", environment: "live" });
    expect(parseSiteKey(SHORT_PUBLIC_KEY)).toEqual({ kind: "public", environment: "test" });
    expect(parseSiteKey(SHORT_SECRET_KEY)).toEqual({ kind: "secret", environment: "test" });
    expect(parseSiteKey("lps_pk_PLACEHOLDER0000000000")).toEqual({ kind: "public", environment: "live" });
  });

  it("rejects dashboard keys and junk", () => {
    expect(parseSiteKey("dfd-platform-secret-key-live-PLACEHOLDER0000000000")).toBeNull();
    expect(parseSiteKey("lpsk_PLACEHOLDER")).toBeNull();
    expect(parseSiteKey("")).toBeNull();
    expect(parseSiteKey(undefined)).toBeNull();
  });

  it("classifies secret keys even when malformed", () => {
    expect(isSecretKey("lps_sk_short")).toBe(true);
    expect(isSecretKey("lps-site-secret-key-x")).toBe(true);
    expect(isSecretKey(PUBLIC_KEY)).toBe(false);
    expect(isPublicKey(SHORT_PUBLIC_KEY)).toBe(true);
  });

  it("maskKey never reveals characters of the key", () => {
    for (const k of [PUBLIC_KEY, SECRET_KEY, SHORT_SECRET_KEY, "lps_sk_short"]) {
      const masked = maskKey(k);
      expect(masked).not.toContain(k.slice(-6));
      expect(masked).toMatch(/key/);
    }
    expect(maskKey(SECRET_KEY)).toBe("secret site key (test)");
  });
});

describe("key guard (server runtime)", () => {
  it("allows a secret key in server code", () => {
    expect(new SiteClient({ key: SECRET_KEY }).kind).toBe("secret");
  });

  it("throws when any NEXT_PUBLIC_* variable holds a secret key", () => {
    process.env.NEXT_PUBLIC_LEAK = SECRET_KEY;
    expect(() => new SiteClient({ key: PUBLIC_KEY })).toThrow(/secret site key is in NEXT_PUBLIC_LEAK/);
  });

  it("the browser build refuses a secret key even with no window (web workers)", async () => {
    vi.resetModules();
    const mod = await import("../src/browser.js");
    expect(() => new mod.SiteClient({ key: SECRET_KEY })).toThrow(/SECRET site key reached browser code/);
    expect(() => new mod.SiteClient({ key: SHORT_SECRET_KEY })).toThrow(/SECRET site key/);
    expect(() => new mod.SiteClient({ key: "lps_sk_short" })).toThrow(/SECRET site key/);
    expect(new mod.SiteClient({ key: PUBLIC_KEY }).kind).toBe("public");
  });

  it("no key value appears in guard errors", () => {
    process.env.NEXT_PUBLIC_LEAK = SECRET_KEY;
    try {
      new SiteClient({ key: PUBLIC_KEY });
    } catch (err: any) {
      expect(err.message).not.toContain(SECRET_KEY);
    }
  });
});

describe("lp-sdk/server", () => {
  it("reads LPS_SITE_KEY and LPS_API_URL", () => {
    process.env.LPS_SITE_KEY = SECRET_KEY;
    process.env.LPS_API_URL = "http://localhost:8000/";
    const lps = createSiteClient();
    expect(lps.kind).toBe("secret");
    expect(lps.baseURL).toBe("http://localhost:8000");
  });

  it("defaults to the old host and lets options win", () => {
    process.env.LPS_SITE_KEY = SECRET_KEY;
    expect(createSiteClient().baseURL).toBe("https://api.localplugseo.com");
    expect(createSiteClient({ key: PUBLIC_KEY, baseURL: "http://127.0.0.1:1" }).kind).toBe("public");
  });

  it("explains a missing key", () => {
    expect(() => createSiteClient()).toThrow(/Set LPS_SITE_KEY \(NOT NEXT_PUBLIC_\*\)/);
  });
});
