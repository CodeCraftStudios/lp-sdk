/**
 * lp-sdk/react: React components.
 *
 *   import { DashImage, DashVideo, LpImageManifest } from "lp-sdk/react";
 *
 * Each component file carries its own "use client"; this index does not, so
 * it is importable from Server Components too.
 */

export { DashImage, LpImage, default as DashImageDefault } from "./DashImage.js";
export type { DashImageProps, DashImageData, DashImageVariant } from "./DashImage.js";
export { DashVideo, LpVideo, default as DashVideoDefault } from "./DashVideo.js";
export type { DashVideoProps, DashVideoData, DashVideoRendition } from "./DashVideo.js";
export { LpImageManifest, ImageManifestProvider, useImageManifest } from "./ImageManifest.js";
export type { LpImageManifestProps } from "./ImageManifest.js";
// Pure helpers come from utils (not from the "use client" files), so a Server
// Component that imports them gets real functions, not client references.
export { pickVideoUrl, resolveImage as resolveDashImage, SHIMMER_SVG } from "../utils/image.js";
export type { ImageManifest, ImageManifestEntry } from "../utils/image.js";
