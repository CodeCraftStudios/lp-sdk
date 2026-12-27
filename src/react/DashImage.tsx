"use client";

/**
 * <DashImage />: responsive image with LQIP blur-up and progressive loading.
 *
 *   import { DashImage } from "lp-sdk/react/DashImage";
 *   <DashImage image={file} alt="Storefront" sizes="(min-width:1024px) 50vw, 100vw" />
 *   <DashImage src="/images/hero.webp" alt="" priority />
 *
 * `image` is any platform file object ({ url, lqip?, variants_ready?,
 * variants: { webp: [{ width, url }] } }) or a URL string; a bare `src` works
 * as a drop-in <img>. A committed public/ path without variants is upgraded
 * from the build-cut manifest: the `manifest` prop, else the nearest
 * <LpImageManifest>, else the manifest `lp-sdk images` wrote into this package.
 *
 * Compiled JavaScript (no .jsx), so no `transpilePackages` is needed.
 * Every attribute it does not consume (id, title, aria-*, data-*, draggable,
 * onClick...) is passed through to the <img>.
 */

import React, { useEffect, useRef, useState } from "react";
import { publicEnvAssetPrefix } from "../core/config.js";
import {
  SHIMMER_SVG,
  imageLadder,
  normalizeMediaUrl,
  primaryImageSrc,
  resolveImage,
  type ImageData,
  type ImageManifest,
  type ImageVariant,
} from "../utils/image.js";
import { useImageManifest } from "./ImageManifest.js";
import GENERATED_MANIFEST from "./manifest.generated.js";

export type DashImageVariant = ImageVariant;
export type DashImageData = ImageData;
export { resolveImage as resolveDashImage, SHIMMER_SVG };

export interface DashImageProps extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, "src"> {
  /** Platform file object (variants + LQIP) or a URL string. */
  image?: DashImageData | string | null;
  /** Bare image URL, used when `image` is not supplied. */
  src?: string | null;
  alt?: string;
  /** Default "100vw". */
  sizes?: string;
  className?: string;
  style?: React.CSSProperties;
  /** Above the fold: eager loading + fetchpriority="high". */
  priority?: boolean;
  /** No blur/shimmer background while loading. */
  noBlur?: boolean;
  /** Cover the positioned parent (position:absolute; inset:0). */
  fill?: boolean;
  /** Shown when the original fails too. */
  fallbackSrc?: string;
  /** A build-cut manifest for this image; overrides <LpImageManifest>. */
  manifest?: ImageManifest | null;
}

// React 19 knows `fetchPriority`; React 18 warns and wants the lowercase DOM attribute.
const FETCH_PRIORITY_PROP = parseInt(String(React.version || "18"), 10) >= 19 ? "fetchPriority" : "fetchpriority";

const OWN_PROPS: Record<string, 1> = {
  image: 1, alt: 1, sizes: 1, className: 1, style: 1, priority: 1, noBlur: 1, fill: 1, onLoad: 1,
  onError: 1, src: 1, width: 1, height: 1, loading: 1, fallbackSrc: 1, manifest: 1, srcSet: 1,
};

export function DashImage(props: DashImageProps): React.JSX.Element | null {
  const {
    image: rawImage,
    src,
    alt = "",
    sizes = "100vw",
    className = "",
    style,
    priority = false,
    noBlur = false,
    fill = false,
    onLoad,
    onError,
    width,
    height,
    loading,
    fallbackSrc,
    manifest: manifestProp,
  } = props;

  const passthrough: Record<string, unknown> = {};
  for (const key in props) {
    if (Object.prototype.hasOwnProperty.call(props, key) && !OWN_PROPS[key]) passthrough[key] = (props as any)[key];
  }

  const contextManifest = useImageManifest();
  const [loaded, setLoaded] = useState(false);
  // 0 = variants, 1 = original only, 2 = fallbackSrc.
  const [failures, setFailures] = useState(0);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    if (imgRef.current && imgRef.current.complete && imgRef.current.naturalWidth > 0) setLoaded(true);
  }, []);

  const manifest = manifestProp || contextManifest || (GENERATED_MANIFEST as ImageManifest);
  const image = resolveImage(rawImage, src, manifest, publicEnvAssetPrefix());
  if (!image) return null;

  const useVariants = failures === 0 && !!image.variants_ready;
  const ladder = useVariants ? imageLadder(image) : [];
  const srcSet = ladder.length ? ladder.map((v) => `${v.url} ${v.width}w`).join(", ") : undefined;
  let currentSrc = ladder.length ? primaryImageSrc(image, ladder) : image.url;
  if (failures >= 2 && fallbackSrc) currentSrc = normalizeMediaUrl(fallbackSrc);

  const handleError = (e: React.SyntheticEvent<HTMLImageElement, Event>) => {
    // First failure drops the variants and retries the original; the second
    // moves to fallbackSrc when there is one. Each step happens once.
    setFailures((n) => (n === 0 && ladder.length ? 1 : fallbackSrc && n < 2 ? 2 : 3));
    setLoaded(true);
    if (onError) onError(e);
  };

  const handleLoad = (e: React.SyntheticEvent<HTMLImageElement, Event>) => {
    setLoaded(true);
    if (onLoad) onLoad(e);
  };

  const blur = !loaded && !noBlur ? image.lqip || (ladder.length ? SHIMMER_SVG : null) : null;
  const mergedStyle: React.CSSProperties = Object.assign(
    {},
    blur ? { backgroundImage: `url("${blur}")`, backgroundSize: "cover", backgroundPosition: "center" } : {},
    fill ? { position: "absolute", inset: 0, width: "100%", height: "100%" } : {},
    style || {}
  );

  return React.createElement(
    "img",
    Object.assign(
      {},
      passthrough,
      {
        ref: imgRef,
        src: currentSrc,
        srcSet,
        sizes: srcSet ? sizes : undefined,
        alt,
        width: fill ? undefined : width,
        height: fill ? undefined : height,
        loading: loading || (priority ? "eager" : "lazy"),
        decoding: "async" as const,
        onLoad: handleLoad,
        onError: handleError,
        className,
        style: mergedStyle,
      },
      priority ? { [FETCH_PRIORITY_PROP]: "high" } : {}
    ) as any
  );
}

/** LocalPlug-named alias of DashImage. */
export const LpImage = DashImage;

export default DashImage;
