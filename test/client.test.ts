import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SiteClient, SiteApiError, LPS_CACHE_TAG, DEFAULT_API_BASE } from "../src/index.js";
import { PUBLIC_KEY, SECRET_KEY, json, mockFetch, WHOAMI } from "./helpers.js";

const ENV_NAMES = ["NODE_ENV", "NEXT_PUBLIC_LPS_SITE_KEY", "NEXT_PUBLIC_LPS_API_URL", "LPS_API_URL", "LPS_SITE_KEY"];
let saved: Record<string, string | undefined> = {};

beforeEach(() => {
  saved = Object.fromEntries(ENV_NAMES.map((n) => [n, process.env[n]]));
  for (const n of ENV_NAMES) if (n !== "NODE_ENV") delete process.env[n];
  process.env.NODE_ENV = "test";
});
afterEach(() => {
  for (const [n, v] of Object.entries(saved)) {
    if (v === undefined) delete process.env[n];
    else process.env[n] = v;
  }
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("configuration", () => {
  it("defaults to the same API host as localplugseo-sdk", () => {
    const lps = new SiteClient({ key: PUBLIC_KEY });
    expect(DEFAULT_API_BASE).toBe("https://api.localplugseo.com");
    expect(lps.baseURL).toBe("https://api.localplugseo.com");
  });

  it("baseURL option wins, trailing slash stripped", () => {
    expect(new SiteClient({ key: PUBLIC_KEY, baseURL: "http://localhost:8000/" }).baseURL).toBe("http://localhost:8000");
  });

  it("falls back to NEXT_PUBLIC_LPS_API_URL, then (server) LPS_API_URL", () => {
    process.env.LPS_API_URL = "http://localhost:9000";
    expect(new SiteClient({ key: PUBLIC_KEY }).baseURL).toBe("http://localhost:9000");
    process.env.NEXT_PUBLIC_LPS_API_URL = "http://localhost:7000";
    expect(new SiteClient({ key: PUBLIC_KEY }).baseURL).toBe("http://localhost:7000");
  });

  it("reads the PUBLIC key from NEXT_PUBLIC_LPS_SITE_KEY when no key is passed", () => {
    process.env.NEXT_PUBLIC_LPS_SITE_KEY = PUBLIC_KEY;
    const lps = new SiteClient();
    expect(lps.kind).toBe("public");
    expect(lps.environment).toBe("test");
  });

  it("never reads LPS_SITE_KEY in the main entry", () => {
    process.env.LPS_SITE_KEY = SECRET_KEY;
    expect(() => new SiteClient()).toThrow(/site key is required/);
  });

  it("requires a key and rejects malformed ones without echoing them", () => {
    expect(() => new SiteClient({})).toThrow(/site key is required/);
    const bad = "not-a-real-key-value-12345";
    try {
      new SiteClient({ key: bad });
      throw new Error("expected a throw");
    } catch (err: any) {
      expect(err.message).toMatch(/invalid site key/);
      expect(err.message).not.toContain(bad);
    }
  });

  it("keeps the key out of JSON dumps", () => {
    const lps = new SiteClient({ key: PUBLIC_KEY });
    expect(JSON.stringify(lps)).not.toContain(PUBLIC_KEY);
  });
});

describe("request building", () => {
  it("pairs first via whoami, then sends X-Site-Key to the module path", async () => {
    const { fetch, calls } = mockFetch(() => json({ content: [], total: 0, limit: 100, offset: 0 }));
    const lps = new SiteClient({ key: PUBLIC_KEY, fetch });
    await lps.content.list({ section: "home", limit: 5, offset: undefined as any });
    expect(calls.map((c) => c.url)).toEqual([
      "https://api.localplugseo.com/v1/site/whoami",
      "https://api.localplugseo.com/v1/site/content?section=home&limit=5",
    ]);
    const headers = calls[1].init.headers as Record<string, string>;
    expect(headers["X-Site-Key"]).toBe(PUBLIC_KEY);
    expect(headers["Content-Type"]).toBeUndefined();
    expect(calls[1].init.cache).toBe("no-store");
  });

  it("pairs once per client", async () => {
    const { fetch, calls } = mockFetch(() => json({ files: [] }));
    const lps = new SiteClient({ key: PUBLIC_KEY, fetch });
    await lps.files.list();
    await lps.files.list({ folder: "GALLERY" });
    expect(calls.filter((c) => c.url.endsWith("/whoami"))).toHaveLength(1);
    expect(calls[2].url).toBe("https://api.localplugseo.com/v1/site/files?folder=GALLERY");
  });

  it("encodes slugs and posts JSON bodies with the honeypot", async () => {
    const { fetch, calls } = mockFetch(() => json({ created: true }));
    const lps = new SiteClient({ key: PUBLIC_KEY, fetch });
    await lps.forms.submit("free audit", { email: "jane@example.test" }, { honeypot: "", meta: { page: "/" } });
    await lps.leads.submit({ name: "Jane" }, { honeypot: "bot" });
    await lps.customers.subscribe({ email: "jane@example.test" });
    const [form, lead, customer] = calls.slice(1);
    expect(form.url).toBe("https://api.localplugseo.com/v1/site/forms/free%20audit/submissions");
    expect(form.init.method).toBe("POST");
    expect((form.init.headers as any)["Content-Type"]).toBe("application/json");
    expect(JSON.parse(String(form.init.body))).toEqual({ values: { email: "jane@example.test" }, _hp: "", meta: { page: "/" } });
    expect(JSON.parse(String(lead.init.body))).toEqual({ data: { name: "Jane" }, _hp: "bot" });
    expect(customer.url).toMatch(/\/v1\/site\/customers$/);
  });

  it("uses Next's Data Cache for server GETs in production, tagged localplugseo", async () => {
    process.env.NODE_ENV = "production";
    const { fetch, calls } = mockFetch(() => json({ products: [] }));
    const lps = new SiteClient({ key: PUBLIC_KEY, fetch });
    await lps.products.list({ category: "flower" });
    const call = calls[1];
    expect(call.init.next).toEqual({ revalidate: 300, tags: [LPS_CACHE_TAG] });
    expect(call.init.cache).toBeUndefined();
  });

  it("never caches live reads (giveaways, deals) or writes", async () => {
    process.env.NODE_ENV = "production";
    const { fetch, calls } = mockFetch(() => json({ giveaways: [], deals: [], ok: true }));
    const lps = new SiteClient({ key: PUBLIC_KEY, fetch });
    await lps.giveaways.list({ entry_token: "tok" });
    await lps.deals.list();
    await lps.giveaways.enter({ giveaway_id: "g1" });
    for (const c of calls.slice(1)) {
      expect(c.init.cache).toBe("no-store");
      expect(c.init.next).toBeUndefined();
    }
    expect(calls[1].url).toBe("https://api.localplugseo.com/v1/site/giveaways?entry_token=tok");
  });

  it("helpers: categories.getFile/gallery, locations.getFile, files.url, content.data", async () => {
    const files = [
      { url: "https://cdn.example.test/hero.webp", metadata: { label: "hero" } },
      { url: "https://cdn.example.test/g1.webp", metadata: {} },
    ];
    const { fetch } = mockFetch((c) => {
      if (c.url.includes("/categories/")) return json({ category: { id: "c1", files } });
      if (c.url.includes("/locations")) return json({ business_name: "X", locations: [{ id: "a", metadata: {}, files: [{ url: "u-a", metadata: { label: "cover" } }] }, { id: "b", metadata: {}, files: [{ url: "u-b", metadata: { label: "cover" } }] }] });
      if (c.url.includes("/files")) return json({ files: [{ url: "https://cdn.example.test/logo.png" }] });
      if (c.url.includes("/content/missing")) return json({ error: "not_found" }, 404);
      return json({});
    });
    const lps = new SiteClient({ key: PUBLIC_KEY, fetch });
    expect((await lps.categories.getFile("flower", "hero"))?.url).toBe(files[0].url);
    expect((await lps.categories.gallery("flower")).map((f) => f.url)).toEqual([files[1].url]);
    expect(await lps.locations.getFileUrl("cover")).toBe("u-a");
    expect(await lps.locations.getFileUrl("cover", "b")).toBe("u-b");
    expect(await lps.files.url("logo")).toBe("https://cdn.example.test/logo.png");
    expect(await lps.content.data("missing")).toBeNull();
  });
});

describe("error handling", () => {
  it("throws SiteApiError with status, code, payload and a hint", async () => {
    const { fetch } = mockFetch(() => json({ error: "origin_not_allowed", message: "Origin not allowed" }, 403));
    const lps = new SiteClient({ key: PUBLIC_KEY, fetch });
    const err: any = await lps.content.get("home").catch((e) => e);
    expect(err).toBeInstanceOf(SiteApiError);
    expect(err.status).toBe(403);
    expect(err.code).toBe("origin_not_allowed");
    expect(err.payload).toEqual({ error: "origin_not_allowed", message: "Origin not allowed" });
    expect(err.message).toMatch(/^Origin not allowed\n→ Add this domain/);
    expect(err.message).not.toContain(PUBLIC_KEY);
  });

  it("survives a non-JSON error body", async () => {
    const { fetch } = mockFetch(() => new Response("<html>bad gateway</html>", { status: 502 }));
    const lps = new SiteClient({ key: PUBLIC_KEY, fetch });
    const err: any = await lps.content.get("home").catch((e) => e);
    expect(err.status).toBe(502);
    expect(err.message).toBe("Site API error (502)");
  });

  it("waits out a 429 on GETs (Retry-After honoured) and succeeds", async () => {
    vi.useFakeTimers();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    let n = 0;
    const { fetch, calls } = mockFetch(() => (n++ === 0 ? json({ error: "rate_limited" }, 429, { "retry-after": "2" }) : json({ products: [1] })));
    const lps = new SiteClient({ key: PUBLIC_KEY, fetch });
    const p = lps.products.list();
    await vi.advanceTimersByTimeAsync(2000);
    await expect(p).resolves.toEqual({ products: [1] });
    expect(calls.filter((c) => c.url.includes("/products"))).toHaveLength(2);
    expect(warn.mock.calls.flat().join(" ")).not.toContain(PUBLIC_KEY);
  });

  it("gives up after the configured attempts", async () => {
    vi.useFakeTimers();
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { fetch, calls } = mockFetch(() => json({ error: "rate_limited" }, 429));
    const lps = new SiteClient({ key: PUBLIC_KEY, fetch, rateLimit: { attempts: 2, windowMs: 10 } });
    const p = lps.products.list().catch((e) => e);
    await vi.advanceTimersByTimeAsync(50);
    const err: any = await p;
    expect(err.status).toBe(429);
    expect(calls.filter((c) => c.url.includes("/products"))).toHaveLength(2);
  });

  it("never retries a POST", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "rate_limited" }, 429));
    const lps = new SiteClient({ key: PUBLIC_KEY, fetch });
    await expect(lps.leads.submit({ name: "x" })).rejects.toMatchObject({ status: 429 });
    expect(calls.filter((c) => c.url.includes("/leads"))).toHaveLength(1);
  });

  it("rateLimit.attempts = 1 sends each GET once (what sites patched _rawFetch for)", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "rate_limited" }, 429));
    const lps = new SiteClient({ key: PUBLIC_KEY, fetch, rateLimit: { attempts: 1 } });
    await expect(lps.content.list()).rejects.toMatchObject({ status: 429 });
    expect(calls.filter((c) => c.url.includes("/content"))).toHaveLength(1);
  });

  it("keeps _rawFetch/_sendOnce overridable, as Lionheart's lib/lps.ts does", async () => {
    const { fetch, calls } = mockFetch(() => json({ content: [] }));
    const lps = new SiteClient({ key: PUBLIC_KEY, fetch });
    const c = lps as unknown as { _rawFetch: unknown; _sendOnce: (p: string, o?: object) => Promise<unknown> };
    c._rawFetch = (path: string, options?: object) => c._sendOnce(path, options);
    await lps.content.list();
    expect(calls).toHaveLength(2);
  });

  it("refuses another platform's key and does not cache the refusal", async () => {
    let slug = "some-other-platform";
    const fetch = vi.fn(async (input: RequestInfo | URL) =>
      String(input).endsWith("/whoami") ? json({ ...WHOAMI, platform: { slug, name: "Other" } }) : json({ content: [] })
    ) as unknown as typeof globalThis.fetch;
    const lps = new SiteClient({ key: PUBLIC_KEY, fetch });
    await expect(lps.content.list()).rejects.toThrow(/belongs to the 'some-other-platform' platform/);
    slug = "localplugseo";
    await expect(lps.content.list()).resolves.toEqual({ content: [] });
  });
});

describe("klaviyo", () => {
  it("is a no-op without an account", async () => {
    const { fetch } = mockFetch(() => json({ error: "module_not_enabled" }, 404));
    const lps = new SiteClient({ key: PUBLIC_KEY, fetch });
    expect(lps.klaviyo.configured).toBe(false);
    await expect(lps.klaviyo.entered({ email: "a@example.test" }, { id: "g1" })).resolves.toEqual({ ok: false, skipped: true });
  });

  it("sends profile, subscription and two events with unique ids", async () => {
    const { fetch, calls } = mockFetch(() => json({}, 202));
    const lps = new SiteClient({ key: PUBLIC_KEY, fetch, klaviyo: { publicKey: "PLACEH", listId: "LIST01" } });
    const res = await lps.klaviyo.entered({ email: "A@example.test", first_name: "A" }, { id: "g1", prize_title: "Prize" });
    expect(res).toEqual({ ok: true, errors: [] });
    const klaviyoCalls = calls.filter((c) => c.url.startsWith("https://a.klaviyo.com/client/"));
    expect(klaviyoCalls.map((c) => new URL(c.url).pathname)).toEqual([
      "/client/profiles/",
      "/client/subscriptions/",
      "/client/events/",
      "/client/events/",
    ]);
    expect(JSON.parse(String(klaviyoCalls[3].init.body)).data.attributes.unique_id).toBe("entered:g1:a@example.test");
  });
});
