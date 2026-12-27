/**
 * lp-sdk/media: the build-cut image manifest, as data a site owns.
 *
 * `lp-sdk images` (and `lp-sdk build`) cut a WebP ladder for every raster in
 * public/ and write public/_gen/images.json. Import that file in your own code
 * and either look images up yourself or hand it to <LpImageManifest>:
 *
 *   import manifest from "@/public/_gen/images.json";
 *   import { createMedia } from "lp-sdk/media";
 *   export const { imageOf } = createMedia(manifest);
 *
 *   <DashImage image={imageOf("/images/hero.webp")} alt="" />
 *
 * With NEXT_PUBLIC_ASSET_PREFIX set (by `lp-sdk build`), URLs resolve under it.
 */

import { publicEnvAssetPrefix } from "../core/config.js";
import { imageFromManifest, normalizeMediaUrl, type ImageData, type ImageManifest, type VideoData } from "../utils/image.js";

export type { ImageManifest, ImageManifestEntry, ImageData, VideoData } from "../utils/image.js";

export function createMedia(manifest: ImageManifest | null | undefined, options: { prefix?: string } = {}) {
  const prefix = options.prefix ?? publicEnvAssetPrefix();

  /** The ladder for a committed path, or a plain { url } when the build has not cut it. */
  function imageOf(src: string): ImageData | null {
    if (!src) return null;
    return imageFromManifest(src, manifest, prefix) || { url: normalizeMediaUrl(src) };
  }

  /** Whether the build cut a ladder for this path. */
  function has(src: string): boolean {
    return !!imageFromManifest(src, manifest, prefix);
  }

  /** A site video by path, for <DashVideo video={...}>. */
  function videoOf(src: string, extra: Partial<VideoData> = {}): VideoData | null {
    return src ? { ...extra, url: normalizeMediaUrl(src) } : null;
  }

  return { imageOf, videoOf, has, manifest: manifest || {} };
}
