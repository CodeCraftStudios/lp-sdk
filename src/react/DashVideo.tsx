"use client";

/**
 * <DashVideo />: a <video> for LocalPlug media.
 *
 *   import { DashVideo } from "lp-sdk/react/DashVideo";
 *   <DashVideo video={file} autoPlay muted loop playsInline />
 *   <DashVideo src="/hero/backdrop.mp4" poster="/hero/backdrop.webp" muted loop autoPlay playsInline />
 *
 * `video` is a platform file ({ url, poster?, poster_lqip?, renditions?:
 * [{ height, url }] }) or a URL string. With renditions it plays the tallest
 * one no taller than `maxHeight` (default 1080) and falls back to the original
 * `url` if that rendition fails to load. Every other attribute and the ref
 * pass straight through. `fragment` is appended to the URL (e.g. "#t=3.2").
 *
 * Lazy by default: preload="metadata" unless the video autoplays or you set
 * `preload` yourself, so a below-the-fold video does not download up front.
 */

import React, { useState } from "react";
import { normalizeMediaUrl, pickVideoUrl, type VideoData, type VideoRendition } from "../utils/image.js";

export type DashVideoData = VideoData;
export type DashVideoRendition = VideoRendition;

export interface DashVideoProps extends Omit<React.VideoHTMLAttributes<HTMLVideoElement>, "src"> {
  video?: DashVideoData | string | null;
  src?: string | null;
  fragment?: string;
  /** The tallest rendition to play. Default 1080. */
  maxHeight?: number;
}

export { pickVideoUrl };

export const DashVideo = React.forwardRef<HTMLVideoElement, DashVideoProps>(function DashVideo(
  { video, src, fragment = "", maxHeight = 1080, poster, style, preload, onError, autoPlay, ...rest },
  ref
) {
  const [renditionFailed, setRenditionFailed] = useState(false);
  const data = video && typeof video === "object" ? video : null;
  const picked = renditionFailed && data ? normalizeMediaUrl(data.url) : pickVideoUrl(video, maxHeight);
  const url = picked || normalizeMediaUrl(src ?? "");
  const hasRenditions = !!data?.renditions?.some((r) => r && r.url && r.height > 0);
  const posterUrl = poster ?? (data?.poster ? normalizeMediaUrl(data.poster) : undefined);
  const lqip = data?.poster_lqip;
  const merged: React.CSSProperties | undefined = lqip
    ? { backgroundImage: `url("${lqip}")`, backgroundSize: "cover", backgroundPosition: "center", ...style }
    : style;

  const handleError = (e: React.SyntheticEvent<HTMLVideoElement, Event>) => {
    if (hasRenditions && !renditionFailed && data?.url) setRenditionFailed(true);
    if (onError) onError(e);
  };

  return (
    <video
      ref={ref}
      {...rest}
      autoPlay={autoPlay}
      preload={preload ?? (autoPlay ? undefined : "metadata")}
      poster={posterUrl || undefined}
      style={merged}
      onError={handleError}
      src={url ? `${url}${fragment}` : undefined}
    />
  );
});

/** LocalPlug-named alias of DashVideo. */
export const LpVideo = DashVideo;

export default DashVideo;
