/**
 * Image and video URL helpers, shared by <DashImage>, <DashVideo> and
 * lp-sdk/media. Pure functions: safe in Server Components, the browser and
 * the CLI. Nothing reads window.
 */

export interface ImageVariant {
  width: number;
  url: string;
}

/** Any platform file object (lps.files, a location's or category's files) or build-cut image. */
export interface ImageData {
  url: string;
  lqip?: string | null;
  variants_ready?: boolean;
  variants?: { webp?: ImageVariant[] | null; avif?: ImageVariant[] | null; [k: string]: ImageVariant[] | null | undefined } | null;
  width?: number;
  height?: number;
  [key: string]: unknown;
}

/** One entry of public/_gen/images.json, as `lp-sdk images` writes it. */
export interface ImageManifestEntry {
  /** Source width and height. */
  w: number;
  h: number;
  /** The widths cut, ascending; the last is the source's own width. */
  widths: number[];
  lqip?: string | null;
}

/** public/_gen/images.json: keyed by the committed path, "/images/hero.webp". */
export type ImageManifest = Record<string, ImageManifestEntry>;

/** Where `lp-sdk images` writes the cuts, under public/. Must match the CLI. */
export const GENERATED_IMAGE_DIR = "/_gen/img";

/**
 * A safe absolute-or-site URL:
 *   "https://..." / data: / blob:  unchanged
 *   "//host/path"                  "https://host/path"
 *   "/images/x.webp"               unchanged (the site's own public/ file)
 *   empty / null                   ""
 */
export function normalizeMediaUrl(src: string | null | undefined): string {
  if (!src || typeof src !== "string") return "";
  const s = src.trim();
  if (!s) return "";
  if (s.startsWith("//")) return `https:${s}`;
  return s;
}

/** Prefix a root-relative URL with the site's asset prefix (the CDN), when one is set. */
export function withAssetPrefix(url: string, prefix: string): string {
  const p = (prefix || "").replace(/\/+$/, "");
  return p && url.charAt(0) === "/" && !url.startsWith("//") ? p + url : url;
}

/** "/images/a/b.webp" at 640 -> "/_gen/img/images/a/b-webp-640.webp". Must match the CLI's outStem. */
export function cutUrl(src: string, width: number): string {
  return GENERATED_IMAGE_DIR + src.replace(/\.([^./]+)$/, "-$1") + "-" + width + ".webp";
}

/**
 * The build-cut ladder for a committed public/ path, shaped as ImageData, or
 * null when the manifest has no entry (SVGs, logos under the width floor,
 * anything the generator has not seen).
 */
export function imageFromManifest(src: string | null | undefined, manifest: ImageManifest | null | undefined, prefix = ""): ImageData | null {
  if (!src || src.charAt(0) !== "/" || src.startsWith("//") || !manifest) return null;
  const path = src.split(/[?#]/)[0];
  const entry = manifest[path];
  if (!entry || !Array.isArray(entry.widths) || !entry.widths.length) return null;
  return {
    url: withAssetPrefix(path, prefix),
    lqip: entry.lqip || null,
    variants_ready: true,
    variants: {
      webp: entry.widths.map((w) => ({ width: w, url: withAssetPrefix(cutUrl(path, w), prefix) })),
    },
    width: entry.w,
    height: entry.h,
  };
}

/** Variants with a url and a positive width, ascending, one per width. */
export function sortVariants(list: readonly (ImageVariant | null | undefined)[] | null | undefined): ImageVariant[] {
  if (!Array.isArray(list)) return [];
  const seen = new Set<number>();
  return list
    .filter((v): v is ImageVariant => !!v && typeof v.url === "string" && !!v.url && Number(v.width) > 0)
    .map((v) => ({ width: Number(v.width), url: normalizeMediaUrl(v.url) }))
    .sort((a, b) => a.width - b.width)
    .filter((v) => (seen.has(v.width) ? false : (seen.add(v.width), true)));
}

/** "a.webp 320w, b.webp 640w", or undefined for an empty ladder. */
export function buildSrcSet(list: readonly (ImageVariant | null | undefined)[] | null | undefined): string | undefined {
  const sorted = sortVariants(list);
  return sorted.length ? sorted.map((v) => `${v.url} ${v.width}w`).join(", ") : undefined;
}

/**
 * The ladder to put in srcset: the WebP variants, topped with the original
 * when it is wider than the widest variant, so a big screen is never capped
 * below the uploaded resolution.
 */
export function imageLadder(image: ImageData): ImageVariant[] {
  const sorted = sortVariants(image.variants?.webp);
  if (!sorted.length) return sorted;
  const top = sorted[sorted.length - 1].width;
  const url = normalizeMediaUrl(image.url);
  if (image.width && image.width > top && !sorted.some((v) => v.url === url)) {
    return [...sorted, { width: image.width, url }];
  }
  return sorted;
}

/** The `src` to fall back on: the first variant >= 1024px wide, else the widest, else the original. */
export function primaryImageSrc(image: ImageData, ladder: ImageVariant[] = imageLadder(image)): string {
  if (!ladder.length) return normalizeMediaUrl(image.url);
  return (ladder.find((v) => v.width >= 1024) || ladder[ladder.length - 1]).url;
}

export interface VideoRendition {
  height: number;
  url: string;
}

/** A platform video file, or a site video. */
export interface VideoData {
  url: string;
  width?: number;
  height?: number;
  /** Whether renditions have been made. */
  ready?: boolean;
  poster?: string | null;
  /** A tiny blurred poster, inlined, shown until the poster arrives. */
  poster_lqip?: string | null;
  renditions?: VideoRendition[] | null;
  [key: string]: unknown;
}

/** The URL a video should play: the tallest rendition <= maxHeight, else the smallest, else the original. */
export function pickVideoUrl(video: VideoData | string | null | undefined, maxHeight = 1080): string {
  if (!video) return "";
  if (typeof video === "string") return normalizeMediaUrl(video);
  const renditions = (video.renditions ?? []).filter((r) => r && r.url && r.height > 0);
  if (renditions.length) {
    const sorted = [...renditions].sort((a, b) => a.height - b.height);
    const fits = sorted.filter((r) => r.height <= maxHeight);
    return normalizeMediaUrl((fits.length ? fits[fits.length - 1] : sorted[0]).url);
  }
  return normalizeMediaUrl(video.url);
}

/**
 * What <DashImage> renders, without React: `image` (object or URL) or `src`,
 * normalised, and upgraded from the build-cut manifest when it has no variants.
 * The caller's own LQIP wins over the manifest's.
 */
export function resolveImage(
  image: ImageData | string | null | undefined,
  src: string | null | undefined,
  manifest: ImageManifest | null | undefined,
  prefix = ""
): ImageData | null {
  let data: ImageData | null =
    typeof image === "string" ? (image ? { url: image } : null) : image && image.url ? image : null;
  if (!data && src) data = { url: src };
  if (!data || !data.url) return null;
  data = { ...data, url: normalizeMediaUrl(data.url) };
  if (!data.variants_ready) {
    const generated = imageFromManifest(data.url, manifest, prefix);
    if (generated) data = { ...data, ...generated, lqip: data.lqip || generated.lqip };
  }
  return data;
}

const SHIMMER_SOURCE =
  '<svg width="400" height="400" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0%" stop-color="#222"><animate attributeName="offset" values="-2;1" dur="1.4s" repeatCount="indefinite"/></stop><stop offset="50%" stop-color="#2a2a2a"><animate attributeName="offset" values="-1;2" dur="1.4s" repeatCount="indefinite"/></stop><stop offset="100%" stop-color="#222"><animate attributeName="offset" values="0;3" dur="1.4s" repeatCount="indefinite"/></stop></linearGradient></defs><rect width="400" height="400" fill="url(#g)"/></svg>';

/** The loading shimmer, as a data: URL. Same bytes on server and client. The SVG is ASCII. */
export const SHIMMER_SVG: string =
  "data:image/svg+xml;base64," +
  (typeof btoa === "function" ? btoa(SHIMMER_SOURCE) : (globalThis as any).Buffer.from(SHIMMER_SOURCE).toString("base64"));
