/**
 * The export map, exercised against the BUILT dist (npm test builds first):
 * every subpath resolves under the conditions real bundlers use, its types
 * file exists, and it loads in Node.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "..");
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));

function node(code: string, conditions: string[] = []): string {
  return execFileSync(process.execPath, [...conditions.map((c) => `--conditions=${c}`), "--input-type=module", "-e", code], {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

function resolveIn(spec: string, conditions: string[] = []): string {
  const out = node(`console.log(import.meta.resolve(${JSON.stringify(spec)}))`, conditions);
  return path.relative(root, new URL(out).pathname.replace(/^\/([A-Za-z]:)/, "$1")).split(path.sep).join("/");
}

const subpaths = Object.keys(pkg.exports).filter((k) => k !== "./package.json");

describe("export map", () => {
  it("covers the expected subpaths", () => {
    expect(subpaths).toEqual([
      ".",
      "./react",
      "./react/DashImage",
      "./react/DashVideo",
      "./react/manifest.generated.js",
      "./next",
      "./server",
      "./utils",
      "./media",
    ]);
  });

  it.each(subpaths)("%s: every target and its types exist in dist", (sub) => {
    const entry = pkg.exports[sub];
    for (const [cond, target] of Object.entries(entry)) {
      expect(fs.existsSync(path.join(root, target as string)), `${sub} [${cond}] -> ${target}`).toBe(true);
    }
    expect(entry.types).toMatch(/\.d\.ts$/);
  });

  it.each(subpaths)("%s resolves by package name", (sub) => {
    const spec = sub === "." ? "lp-sdk" : `lp-sdk/${sub.slice(2)}`;
    expect(resolveIn(spec)).toBe((pkg.exports[sub].import as string).replace(/^\.\//, ""));
  });

  it("browser condition: main entry is the browser build, server entry is the refusing stub", () => {
    expect(resolveIn("lp-sdk", ["browser"])).toBe("dist/browser.js");
    expect(resolveIn("lp-sdk/server", ["browser"])).toBe("dist/server/browser.js");
    expect(resolveIn("lp-sdk/server", ["react-server"])).toBe("dist/server/index.js");
    expect(() => node(`await import("lp-sdk/server")`, ["browser"])).toThrow(/bundled for a browser/);
  });

  it("loads every Node-loadable subpath and exposes the documented names", () => {
    const out = node(`
      const names = {};
      for (const s of ["lp-sdk", "lp-sdk/server", "lp-sdk/react", "lp-sdk/react/DashImage", "lp-sdk/react/DashVideo", "lp-sdk/utils", "lp-sdk/media", "lp-sdk/react/manifest.generated.js"]) {
        names[s] = Object.keys(await import(s)).sort();
      }
      console.log(JSON.stringify(names));
    `);
    const names = JSON.parse(out);
    expect(names["lp-sdk"]).toEqual(expect.arrayContaining(["SiteClient", "default", "PLATFORM_SLUG", "PLATFORM_NAME", "KLAVIYO_EVENTS", "SiteApiError", "isSecretKey", "maskKey"]));
    expect(names["lp-sdk/server"]).toEqual(expect.arrayContaining(["createSiteClient", "SiteClient", "PLATFORM_SLUG", "PLATFORM_NAME", "default"]));
    expect(names["lp-sdk/react"]).toEqual(expect.arrayContaining(["DashImage", "LpImage", "DashVideo", "LpVideo", "LpImageManifest", "pickVideoUrl"]));
    expect(names["lp-sdk/react/DashImage"]).toEqual(expect.arrayContaining(["DashImage", "default"]));
    expect(names["lp-sdk/react/DashVideo"]).toEqual(expect.arrayContaining(["DashVideo", "default", "pickVideoUrl"]));
    expect(names["lp-sdk/utils"]).toEqual(expect.arrayContaining(["buildSrcSet", "cutUrl", "pickVideoUrl", "maskKey"]));
    expect(names["lp-sdk/media"]).toEqual(["createMedia"]);
    expect(names["lp-sdk/react/manifest.generated.js"]).toEqual(["default"]);
  });

  it("lp-sdk/next loads through a bundler-style resolver (next has no exports map)", async () => {
    const mod = await import(path.join(root, "dist/next/index.js"));
    expect(Object.keys(mod).sort()).toEqual(["AnalyticsTracker", "LPS_CACHE_TAG", "LpInsights", "revalidateLocalPlug"]);
  });

  it("client component files start with \"use client\"; server-safe entries do not", () => {
    const first = (f: string) => fs.readFileSync(path.join(root, "dist", f), "utf8").split("\n")[0];
    for (const f of ["react/DashImage.js", "react/DashVideo.js", "react/ImageManifest.js", "next/LpInsights.js"]) {
      expect(first(f), f).toBe('"use client";');
    }
    for (const f of ["index.js", "react/index.js", "next/index.js", "server/index.js", "utils/index.js"]) {
      expect(first(f), f).not.toBe('"use client";');
    }
  });

  it("the CLI bin has a shebang and every bin name points at it", () => {
    expect(Object.values(pkg.bin)).toEqual(["./dist/cli/bin.js", "./dist/cli/bin.js", "./dist/cli/bin.js"]);
    expect(fs.readFileSync(path.join(root, "dist/cli/bin.js"), "utf8").startsWith("#!/usr/bin/env node")).toBe(true);
    const usage = execFileSync(process.execPath, [path.join(root, "dist/cli/bin.js")], { encoding: "utf8" });
    expect(usage).toMatch(/Usage: npx lp-sdk <build\|images\|status>/);
  });
});
