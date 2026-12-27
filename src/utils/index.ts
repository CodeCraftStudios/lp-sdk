/**
 * lp-sdk/utils: pure helpers (no React, no network, no window).
 *
 *   import { buildSrcSet, pickVideoUrl, maskKey } from "lp-sdk/utils";
 */

export {
  GENERATED_IMAGE_DIR,
  normalizeMediaUrl,
  withAssetPrefix,
  cutUrl,
  imageFromManifest,
  sortVariants,
  buildSrcSet,
  imageLadder,
  primaryImageSrc,
  pickVideoUrl,
  resolveImage,
  SHIMMER_SVG,
} from "./image.js";
export type {
  ImageVariant,
  ImageData,
  ImageManifest,
  ImageManifestEntry,
  VideoData,
  VideoRendition,
} from "./image.js";
export { parseSiteKey, isSecretKey, isPublicKey, maskKey } from "../core/keys.js";
export type { ParsedSiteKey, SiteKeyKind, SiteKeyEnvironment } from "../core/keys.js";

/** "1.5 KB", as the CLI prints sizes. */
export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(2)} MB`;
  return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

/** Files carrying `metadata.label === label`. */
export function filesByLabel<T extends { metadata?: Record<string, unknown> | null }>(files: readonly T[] | null | undefined, label: string): T[] {
  return (files ?? []).filter((f) => f?.metadata?.label === label);
}
