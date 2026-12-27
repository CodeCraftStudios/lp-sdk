# lp-sdk

The **LocalPlug SEO site SDK**: what a LocalPlug SEO client website (Next.js)
runs on to talk to the LocalPlug SEO site API and CDN. It replaces
`localplugseo-sdk` (installed by sites as `localplug-sdk`) with the same calls
and the same component names, rebuilt the way the DashForDevs SDK
(`dash4devs`) is built: TypeScript, compiled to `dist`, typed subpath exports,
correct `"use client"` boundaries.

Private. Version 0.1.0. ESM only. Node 18+.

- API: `https://api.localplugseo.com` (unchanged default, overridable)
- CDN: `https://cdn.localplugseo.com`

## Install

The package is private and not on npm. Install it from its git repository
once one exists, or vendor it the way Lionheart vendors the old SDK:

```bash
# from a git repo (placeholder path: the repo does not exist yet)
npm install "lp-sdk@github:<owner>/lp-sdk"

# or vendored into the site
npm install ./vendor/lp-sdk
```

Peer dependencies, never bundled: `react >= 18` (for `lp-sdk/react`),
`next >= 14` (for `lp-sdk/next`), and `sharp >= 0.33` (only for the
`lp-sdk images` CLI command). All are optional.

## Quick start (Next.js App Router)

```ts
// lib/lps.ts — one client, browser-safe (PUBLIC key)
import { SiteClient } from "lp-sdk";

export const lps = new SiteClient({
  key: process.env.NEXT_PUBLIC_LPS_SITE_KEY, // lps-site-public-key-... (or lps_pk_...)
  klaviyo: {
    publicKey: process.env.NEXT_PUBLIC_KLAVIYO_PUBLIC_KEY,
    listId: process.env.NEXT_PUBLIC_KLAVIYO_LIST_ID,
  },
});
```

```ts
// lib/lps-server.ts — server code only (SECRET key)
import { createSiteClient } from "lp-sdk/server";

export const lpsServer = createSiteClient(); // reads LPS_SITE_KEY and LPS_API_URL
```

```tsx
// app/layout.tsx (a Server Component)
import manifest from "@/public/_gen/images.json"; // written by `lp-sdk images`
import { LpImageManifest } from "lp-sdk/react";
import { LpInsights } from "lp-sdk/next";
import { lps } from "@/lib/lps";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <LpImageManifest manifest={manifest}>{children}</LpImageManifest>
        <LpInsights client={lps} />
      </body>
    </html>
  );
}
```

```tsx
// app/page.tsx (a Server Component)
import { DashImage } from "lp-sdk/react/DashImage";
import { lpsServer } from "@/lib/lps-server";

export default async function Home() {
  const hero = await lpsServer.files.get("home-hero");
  return (
    <>
      <DashImage image={hero} alt="Storefront" priority sizes="100vw" />
      <DashImage src="/images/badge.webp" alt="" />
    </>
  );
}
```

```jsonc
// package.json: build + CDN deploy, as before
"scripts": { "predev": "lp-sdk images", "build": "lp-sdk build" }
```

No `transpilePackages` entry is needed (the old SDK needed one because it
shipped raw `.jsx`). Leaving one in is harmless.

## Keys

| Key | Where | What it can do |
| --- | --- | --- |
| `lps-site-public-key-<live\|test>-...` (also `lps_pk_...`) | browser and server | read-only, plus form/lead/customer/giveaway submits and insights; origin-locked |
| `lps-site-secret-key-<live\|test>-...` (also `lps_sk_...`) | **server only** | the full site surface, and `lp-sdk build` deploys |
| `dfd-site-*-key-*` | as above | older keys, still accepted |

Guards:

- `new SiteClient({ key })` with a secret key **throws** in any browser
  runtime, and always in the browser build of the main entry (the `browser`
  export condition, which is what client bundles resolve), even where `window`
  is missing (web workers).
- Any `NEXT_PUBLIC_*` variable holding a secret key makes the client throw.
- The main entry never reads `LPS_SITE_KEY`. Only `lp-sdk/server` and the CLI
  do. `lp-sdk/server` throws on load in a browser, and bundles built for a
  browser get a stub that throws.
- Keys never appear in errors, logs, `JSON.stringify(client)` or CLI output.
  The CLI prints `secret site key (live)`. The old CLI printed the last four
  characters.

`lpsk_` and `dfd-platform-*` keys belong to the dashboard and are rejected.

## Environment variables

| Name | Read by | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_LPS_SITE_KEY` | `lp-sdk` (when no `key` option is passed) | PUBLIC site key |
| `LPS_SITE_KEY` | `lp-sdk/server`, CLI | SECRET site key. Never `NEXT_PUBLIC_*` |
| `NEXT_PUBLIC_LPS_API_URL` | `lp-sdk` (when no `baseURL`) | API host override (browser and server) |
| `LPS_API_URL` | `lp-sdk/server`, CLI, `lp-sdk` on the server (when no `baseURL`) | API host override (e.g. `http://localhost:8000`) |
| `NEXT_PUBLIC_ASSET_PREFIX` | `DashImage`, `lp-sdk/media`; written by `lp-sdk build` | CDN prefix for build-cut images |
| `NEXT_PUBLIC_KLAVIYO_PUBLIC_KEY`, `NEXT_PUBLIC_KLAVIYO_LIST_ID` | your code, passed as `klaviyo` | the brand's own Klaviyo account (optional; otherwise loaded from the platform) |

These are the same names the old SDK and its sites used. Defaults:
`https://api.localplugseo.com` for the API.

## Subpaths

### `lp-sdk`: the client

```ts
import { SiteClient } from "lp-sdk";
const lps = new SiteClient({ key: process.env.NEXT_PUBLIC_LPS_SITE_KEY });

await lps.content.list({ section: "home" });         // { content, total, limit, offset }
await lps.content.data("about");                      // data or null on 404
await lps.products.list({ category: "flower" });
await lps.categories.list();  await lps.categories.getFile("thca-flower", "hero");
await lps.files.list({ folder: "GALLERY" });  await lps.files.url("logo");
await lps.locations.list();  await lps.locations.getFileUrl("cover", locationId);
await lps.giveaways.list({ entry_token });  await lps.giveaways.enter({ giveaway_id, email });
await lps.deals.list();
await lps.forms.submit("contact", values, { honeypot, meta: { page: location.href } });
await lps.leads.submit({ name, email }, { honeypot });
await lps.customers.subscribe({ email, source: "footer-newsletter" });
await lps.klaviyo.entered(person, giveaway);          // best-effort, never throws
lps.insights.init({ autoPageviews: false });          // browser only, silent on failure
await lps.whoami();
```

Same request behaviour as the old SDK:
- A whoami pairing check runs once per client.
- `X-Site-Key` is sent on every request.
- Server GETs in production builds go to Next's Data Cache for 300 s, tagged
  `localplugseo`.
- Giveaways and deals are never cached.
- 429s on GETs are waited out (Retry-After, else 61 s, up to 4 attempts).
  Writes are never retried.
- Errors are `SiteApiError` with `status`, `code`, `payload` and a hint line
  for the common ones.

New options: `rateLimit: { attempts, windowMs }` (use `{ attempts: 1 }`
instead of overriding `_rawFetch`) and `fetch` (inject a fetch).

### `lp-sdk/server`: server-only client

```ts
import { createSiteClient } from "lp-sdk/server";
const lps = createSiteClient(); // LPS_SITE_KEY, LPS_API_URL, else the default host
export async function POST(req: Request) {
  await lps.leads.submit(await req.json());
  return Response.json({ ok: true });
}
```

### `lp-sdk/react`: components

```tsx
import { DashImage, DashVideo, LpImageManifest } from "lp-sdk/react";
// or per component, as the old SDK's subpath:
import { DashImage } from "lp-sdk/react/DashImage";
import { DashVideo } from "lp-sdk/react/DashVideo";

<DashImage image={file} alt="Storefront" sizes="(min-width:1024px) 50vw, 100vw" />
<DashImage src="/images/hero.webp" alt="" priority fill className="object-cover" />
<DashImage image={file} alt="" fallbackSrc="/images/placeholder.webp" />

<DashVideo video={videoFile} autoPlay muted loop playsInline />
<DashVideo src="/hero/backdrop.mp4" poster="/hero/backdrop.webp" fragment="#t=2" />
```

`DashImage`:
- Renders a plain `<img>`. When the image has variants, it gets a `srcset`
  built from the WebP ladder, sorted and de-duplicated. If the original is
  wider than the widest variant, the original is added at the top.
- `src` is the first rung of at least 1024 px.
- `sizes` defaults to `100vw`.
- Lazy by default. `priority` makes it eager with `fetchpriority="high"`,
  spelled correctly for React 18 and 19.
- LQIP blur, or a shimmer, shows until the image loads.
- On a load error it drops the variants and retries the original, then tries
  `fallbackSrc`.
- Every attribute it does not use is passed through to the `<img>`.
- A committed `public/` path without variants is upgraded from the build-cut
  manifest. It looks for the manifest in this order:
  1. the `manifest` prop
  2. the nearest `<LpImageManifest>`
  3. the copy `lp-sdk images` writes into the package (the old mechanism,
     kept as a fallback)

`DashVideo`:
- Plays the tallest rendition no taller than `maxHeight` (default 1080). If
  that rendition fails, it falls back to the original.
- Supports a poster and a poster LQIP.
- `preload="metadata"` unless the video autoplays (lazy).
- The ref and every other attribute pass through.

`LpImage` and `LpVideo` are aliases of the same two components. The `Dash*`
names stay primary because that is what every LocalPlug site already imports
(`DashImage` from `localplug-sdk/react/DashImage`) and what dash4devs exports,
so switching is an import rename.

### `lp-sdk/next`: Next.js helpers

```tsx
import { LpInsights, revalidateLocalPlug, LPS_CACHE_TAG } from "lp-sdk/next";

<LpInsights client={lps} />   // replaces each site's hand-written AnalyticsTracker
await revalidateLocalPlug();  // revalidateTag("localplugseo") from your own route/action
```

dash4devs' `next` entry is Tag Manager, which LocalPlug SEO does not have.
What applies here is the analytics tracker every site copied by hand, and
cache revalidation for the `localplugseo` tag the client already puts on
every server read.

### `lp-sdk/utils`: pure helpers

```ts
import { buildSrcSet, cutUrl, imageFromManifest, pickVideoUrl, maskKey, isSecretKey, formatBytes } from "lp-sdk/utils";
```

No React, no network and no `window`, so they are safe anywhere, including
Server Components.

### `lp-sdk/media`: the image manifest as data

```ts
import manifest from "@/public/_gen/images.json";
import { createMedia } from "lp-sdk/media";
export const { imageOf } = createMedia(manifest);

<DashImage image={imageOf("/images/hero.webp")} alt="" />
```

### CLI: `lp-sdk` (also `localplug`, `localplugseo`)

```bash
npx lp-sdk build            # next build + upload changed assets to the CDN + activate
npx lp-sdk build --dry-run  # diff only
npx lp-sdk images           # cut 320/640/1024/1920 WebP + LQIP for public/ (needs sharp, no key)
npx lp-sdk status           # active deployment + the site's asset prefix
```

This is the same CLI as the old SDK, and the old bin names still work, so
`"build": "localplug build"` needs no change. `next.config` still needs
`assetPrefix: process.env.NEXT_PUBLIC_ASSET_PREFIX || undefined`. Deploys use
the SECRET key from `LPS_SITE_KEY` (environment, `.env.local` or `.env`). If
anything is missing, it falls back to a plain `next build`.

## Migration

### What the old SDK (`localplugseo-sdk`, imported as `localplug-sdk`) has

Main entry with `SiteClient`, which has these modules:
- `leads`, `customers`, `content`, `files`, `forms`
- `products`, `categories`, `locations`
- `giveaways`, `deals`
- `insights` (first-party analytics)
- `klaviyo` (per-site Klaviyo)
- `whoami`

Plus:
- a pairing check against the LocalPlug SEO platform, a 429 wait-out,
  Next.js Data Cache tagging, and secret-key guards
- `localplug-sdk/server` (`createSiteClient`)
- `localplug-sdk/react/DashImage`
- a `localplug` CLI with `build`, `images` and `status`

The package is hand-written JS, with a separate hand-written `index.d.ts`.

### What dash4devs has that the old SDK lacks or has broken

- **A working image component.** dash4devs' `DashImage` is compiled
  TypeScript. It reads image data from a manifest the site owns (via
  `createMedia`), never from a file patched into `node_modules`. It accepts a
  URL string as `image`, passes unknown attributes through, adds the original
  to the top of the ladder when it is wider, and spells `fetchpriority`
  correctly for React 18.
- **`DashVideo`** (renditions, poster, poster LQIP). The old SDK has no video
  component, so sites hand-roll `<video>`.
- **A build to `dist` with generated declarations.** dash4devs' types come
  from the source. The old SDK's types are hand-written and drift from the
  code.
- **Typed subpath exports.** dash4devs has `./react`, `./react/DashImage`,
  `./react/DashVideo`, `./next`, `./utils`, `./media` and more. The old SDK has
  no `./react` index, `./next`, `./utils` or `./media`.
- **Export conditions.** In dash4devs, `./server` resolves to a stub that
  throws when bundled for a browser. The old `/server` only checks `window`
  at runtime.
- **Tests.** dash4devs has a vitest suite, type tests and an export surface
  check. The old SDK has none.

### Why `DashImage` did not work in the old SDK

Reading both, and two sites that use it (Lionheart, Smoke Valley):

1. **The responsive data never reached the component.**
   - `localplug images`/`localplug build` writes the ladder manifest into
     `node_modules/localplug-sdk/react/manifest.generated.js`, and DashImage
     imports that file.
   - Any reinstall (`npm install`/`npm ci`, a CI or host build, a git or
     `file:` dependency refresh) puts the empty `export default {}` back.
     `npx` can also run a different copy of the CLI. The bundler can also be
     reading a cached module.
   - When that happens, every `<DashImage src="/...">` silently renders the
     original file with no `srcset`.
   - Smoke Valley's checkout is in exactly this state:
     `public/_gen/images.json` holds the ladder (3.5 KB), while the installed
     `manifest.generated.js` is still `{}`.
2. **Raw `.jsx` in `node_modules`.** The component only builds if each site
   adds `transpilePackages: ["localplug-sdk"]`. Both sites had to.
3. **The CLI rejected current keys.** `cli/config.js` only accepts keys that
   start with `dfd-site-secret-`. Every `lps-site-secret-key-...` key turns
   off the CDN upload ("must be the site's SECRET key"), and the build falls
   back to the origin.
4. **`localplug-sdk/server` cannot load.** `server.js` re-exports
   `PLATFORM_NAME`, which `index.js` never exports. Strict ESM (Node, Vite)
   rejects the import, and webpack warns about it.
5. **Smaller problems:**
   - `fetchPriority` triggers an unknown-prop warning on React 18.
   - Every attribute outside its fixed list (`id`, `title`, `aria-*`,
     `data-*`, `onClick`...) is dropped.
   - `.complete` is true for a broken image, so the blur can clear before an
     error.

### What lp-sdk provides

- **Every old call, unchanged:** same constructor, modules, request paths,
  caching, retry and error behaviour, same types under the same names, same
  env names, same CLI commands and bin names.
- **Image fixes:**
  - `DashImage` is compiled and needs no `transpilePackages`.
  - It takes the manifest from a source the site owns: `<LpImageManifest>`
    or the `manifest` prop, both fed from `public/_gen/images.json`. The
    `node_modules` copy stays only as a fallback.
  - It adds the dash4devs improvements and a `fallbackSrc`.
- **New components:** `DashVideo`, plus the `LpImage`/`LpVideo` aliases.
- **New subpaths:** `lp-sdk/react` index, `lp-sdk/next` (`LpInsights`,
  `revalidateLocalPlug`), `lp-sdk/utils`, `lp-sdk/media`.
- **Guards:**
  - The browser build refuses secret keys unconditionally.
  - `lp-sdk/server` is a throwing stub in browser bundles.
  - The `lps_pk_`/`lps_sk_` short forms are recognised.
  - No key is ever logged.
- **Fixes:** the CLI accepts `lps-site-secret-key-` keys, the
  `PLATFORM_NAME` export works, and `KLAVIYO_EVENTS` is exported from the
  main entry as the old types claimed.
- **New `SiteClient` options:** `rateLimit` (instead of patching
  `_rawFetch`) and `fetch`. `_rawFetch` and `_sendOnce` still exist for sites
  that override them.

### Switching a site

1. Install `lp-sdk` and remove `localplug-sdk`.
2. Rename imports:

   | Before | After |
   | --- | --- |
   | `from "localplug-sdk"` | `from "lp-sdk"` |
   | `from "localplug-sdk/server"` | `from "lp-sdk/server"` |
   | `from "localplug-sdk/react/DashImage"` | `from "lp-sdk/react/DashImage"` (or `"lp-sdk/react"`) |

3. Optional: delete `transpilePackages: ["localplug-sdk"]`.
4. Recommended: wrap the root layout's children in
   `<LpImageManifest manifest={manifest}>`, with the manifest imported from
   `public/_gen/images.json` and `"predev": "lp-sdk images"` added. Without
   this step, behaviour is exactly as before.
5. Optional: replace the hand-written `AnalyticsTracker` with
   `<LpInsights client={lps} />`.
6. Optional: replace any `_rawFetch` override with
   `new SiteClient({ ..., rateLimit: { attempts: 1 } })`.

What changed in behaviour:
- `new SiteClient()` with no `key` now reads `NEXT_PUBLIC_LPS_SITE_KEY`
  instead of throwing.
- With no `baseURL`, `NEXT_PUBLIC_LPS_API_URL` is read, and on the server
  `LPS_API_URL` too. The old main entry ignored the environment. The default
  host is unchanged.
- A malformed secret-looking key is refused in browser code, before format
  validation.
- `createSiteClient` was typed as a main-entry export in the old `index.d.ts`
  but never existed there at runtime. It is only in `lp-sdk/server`.
- `priority` now emits a `fetchpriority` attribute that React 18 accepts
  without warning (React 19 is unchanged).

## Versioning

Semantic versioning, starting at **0.1.0**. While below 1.0, a minor bump
(0.x.0) may change behaviour and is described in the commit history. A patch
bump (0.1.x) only fixes bugs. Pin an exact version or commit in sites. The
package is `private: true`, so it cannot be published to npm by accident.

## Development

```bash
npm install
npm run build        # tsc -> dist
npm test             # builds, then vitest (mocked fetch only; no network)
npx tsc --noEmit     # type-check src + tests
npm run test:types   # type tests against the built declarations
npm pack --dry-run   # published files: dist, README.md, package.json
```

License: UNLICENSED (private), as the old SDK.
