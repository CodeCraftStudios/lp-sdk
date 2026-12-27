import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { pathToFileURL } from "node:url";
import { buildSrcSet, cutUrl, formatBytes, imageFromManifest, pickVideoUrl, primaryImageSrc, imageLadder, withAssetPrefix, filesByLabel } from "../src/utils/index.js";
import { createMedia } from "../src/media/index.js";
import { LPS_CACHE_TAG as CLIENT_TAG } from "../src/client.js";
import { LPS_CACHE_TAG, revalidateLocalPlug } from "../src/next/index.js";
import { calls as revalidateCalls } from "./stubs/next-cache.js";
import { SECRET_KEY, PUBLIC_KEY, SHORT_SECRET_KEY } from "./helpers.js";

describe("image utils", () => {
  it("cutUrl matches the CLI's file naming (extension folded into the stem)", () => {
    expect(cutUrl("/images/a/b.webp", 640)).toBe("/_gen/img/images/a/b-webp-640.webp");
    expect(cutUrl("/images/home/hero.png", 320)).toBe("/_gen/img/images/home/hero-png-320.webp");
  });

  it("buildSrcSet sorts, dedupes and skips broken entries", () => {
    expect(buildSrcSet([{ width: 640, url: "b" }, { width: 320, url: "a" }, { width: 320, url: "dup" }, null, { width: 0, url: "x" }, { width: 9, url: "" }])).toBe("a 320w, b 640w");
    expect(buildSrcSet([])).toBeUndefined();
  });

  it("primaryImageSrc picks the first >= 1024, else the widest, else the original", () => {
    const img = (widths: number[]) => ({ url: "orig", variants_ready: true, variants: { webp: widths.map((w) => ({ width: w, url: `w${w}` })) } });
    expect(primaryImageSrc(img([320, 1024, 1920]))).toBe("w1024");
    expect(primaryImageSrc(img([320, 640]))).toBe("w640");
    expect(primaryImageSrc({ url: "orig" })).toBe("orig");
    expect(imageLadder({ url: "orig", width: 3000, variants: { webp: [{ width: 640, url: "a" }] } }).map((v) => v.width)).toEqual([640, 3000]);
  });

  it("imageFromManifest strips query/hash, skips unknown and protocol-relative paths", () => {
    const manifest = { "/a.png": { w: 800, h: 600, widths: [320, 640, 800] } };
    expect(imageFromManifest("/a.png?v=2", manifest)?.variants?.webp?.length).toBe(3);
    expect(imageFromManifest("/b.png", manifest)).toBeNull();
    expect(imageFromManifest("//cdn/a.png", manifest)).toBeNull();
    expect(imageFromManifest("https://x/a.png", manifest)).toBeNull();
  });

  it("withAssetPrefix only prefixes root-relative paths", () => {
    expect(withAssetPrefix("/a.png", "https://cdn.example.test/p/")).toBe("https://cdn.example.test/p/a.png");
    expect(withAssetPrefix("https://x/a.png", "https://cdn.example.test/p")).toBe("https://x/a.png");
    expect(withAssetPrefix("/a.png", "")).toBe("/a.png");
  });

  it("pickVideoUrl", () => {
    expect(pickVideoUrl(null)).toBe("");
    expect(pickVideoUrl({ url: "o", renditions: [] })).toBe("o");
    expect(pickVideoUrl({ url: "o", renditions: [{ height: 720, url: "a" }, { height: 1080, url: "b" }] }, 900)).toBe("a");
  });

  it("formatBytes and filesByLabel", () => {
    expect(formatBytes(2048)).toBe("2.0 KB");
    expect(filesByLabel([{ metadata: { label: "og" } }, { metadata: {} }], "og")).toHaveLength(1);
  });
});

describe("lp-sdk/media", () => {
  it("imageOf returns the ladder, or a plain url when not cut", () => {
    const { imageOf, has, videoOf } = createMedia({ "/hero.jpg": { w: 2000, h: 1000, widths: [320, 2000], lqip: "L" } }, { prefix: "https://cdn.example.test/s" });
    expect(imageOf("/hero.jpg")?.variants?.webp?.[0]).toEqual({ width: 320, url: "https://cdn.example.test/s/_gen/img/hero-jpg-320.webp" });
    expect(imageOf("/logo.svg")).toEqual({ url: "/logo.svg" });
    expect(has("/hero.jpg")).toBe(true);
    expect(videoOf("/v.mp4", { poster: "/v.webp" })).toEqual({ poster: "/v.webp", url: "/v.mp4" });
  });
});

describe("lp-sdk/next server helpers", () => {
  it("one cache tag everywhere", () => {
    expect(LPS_CACHE_TAG).toBe("localplugseo");
    expect(CLIENT_TAG).toBe(LPS_CACHE_TAG);
  });

  it("revalidateLocalPlug revalidates the SDK's tag (or the given ones)", async () => {
    revalidateCalls.length = 0;
    await revalidateLocalPlug();
    await revalidateLocalPlug(["a", "b"]);
    expect(revalidateCalls.map((c) => c[0])).toEqual(["localplugseo", "a", "b"]);
  });
});

describe("CLI config", () => {
  // The CLI is plain JS importing compiled core modules: test the built copy
  // (npm test builds first). A computed path keeps tsc from needing dist.
  const cliConfig = path.resolve(__dirname, "..", "dist", "cli", "config.js");
  let loadConfig: (cwd: string) => { apiKey: string; apiUrl: string };
  beforeAll(async () => {
    ({ loadConfig } = await import(pathToFileURL(cliConfig).href));
  });
  let dir = "";
  const saved = { key: process.env.LPS_SITE_KEY, url: process.env.LPS_API_URL };
  afterEach(() => {
    if (saved.key === undefined) delete process.env.LPS_SITE_KEY;
    else process.env.LPS_SITE_KEY = saved.key;
    if (saved.url === undefined) delete process.env.LPS_API_URL;
    else process.env.LPS_API_URL = saved.url;
    if (dir) fs.rmSync(dir, { recursive: true, force: true });
  });

  function site(env: string): string {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "lp-sdk-cli-"));
    fs.writeFileSync(path.join(dir, ".env.local"), env);
    return dir;
  }

  it("accepts current lps-site-secret-key-... keys (the old CLI rejected them)", () => {
    delete process.env.LPS_SITE_KEY;
    delete process.env.LPS_API_URL;
    const cfg = loadConfig(site(`LPS_SITE_KEY="${SECRET_KEY}"\n`));
    expect(cfg.apiKey).toBe(SECRET_KEY);
    expect(cfg.apiUrl).toBe("https://api.localplugseo.com");
  });

  it("accepts lps_sk_ and legacy dfd-site-secret- keys, refuses public keys", () => {
    process.env.LPS_SITE_KEY = SHORT_SECRET_KEY;
    expect(loadConfig(site("")).apiKey).toBe(SHORT_SECRET_KEY);
    process.env.LPS_SITE_KEY = "dfd-site-secret-key-live-PLACEHOLDER0000000000";
    expect(loadConfig(site("")).apiKey).toMatch(/^dfd-site-secret-/);
    process.env.LPS_SITE_KEY = PUBLIC_KEY;
    expect(() => loadConfig(site(""))).toThrow(/SECRET key/);
  });
});
