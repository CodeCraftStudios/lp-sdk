// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { SiteClient } from "../src/index.js";
import { PUBLIC_KEY, SECRET_KEY, SHORT_SECRET_KEY } from "./helpers.js";

describe("key guard (browser runtime)", () => {
  it("refuses secret keys in a browser, with a clear message", () => {
    expect(() => new SiteClient({ key: SECRET_KEY })).toThrow(/SECRET site key reached browser code/);
    expect(() => new SiteClient({ key: SHORT_SECRET_KEY })).toThrow(/revoke it now/);
  });

  it("accepts a public key in a browser", () => {
    const lps = new SiteClient({ key: PUBLIC_KEY });
    expect(lps.isServerSide).toBe(false);
  });

  it("lp-sdk/server throws on load in a browser", async () => {
    vi.resetModules();
    await expect(import("../src/server/index.js")).rejects.toThrow(/lp-sdk\/server was loaded in a browser/);
  });

  it("importing the main entry touches no browser storage", async () => {
    vi.resetModules();
    const spy = vi.spyOn(Storage.prototype, "getItem");
    await import("../src/index.js");
    expect(spy).not.toHaveBeenCalled();
  });
});
