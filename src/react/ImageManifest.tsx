"use client";

/**
 * <LpImageManifest manifest={...}>: hands the build-cut image manifest
 * (public/_gen/images.json, written by `lp-sdk images`) to every <DashImage>
 * below it, so a bare `src="/images/hero.webp"` gets its responsive srcset.
 *
 * Put it in the root layout. The layout can be a Server Component: this is a
 * client component and the manifest is plain JSON, so it crosses the boundary.
 *
 *   import manifest from "@/public/_gen/images.json";
 *   import { LpImageManifest } from "lp-sdk/react";
 *   <body><LpImageManifest manifest={manifest}>{children}</LpImageManifest></body>
 */

import React, { createContext, useContext } from "react";
import type { ImageManifest } from "../utils/image.js";

const ImageManifestContext = createContext<ImageManifest | null>(null);

export interface LpImageManifestProps {
  manifest: ImageManifest | null | undefined;
  children?: React.ReactNode;
}

export function LpImageManifest({ manifest, children }: LpImageManifestProps): React.JSX.Element {
  return React.createElement(ImageManifestContext.Provider, { value: manifest || null }, children);
}

/** The nearest <LpImageManifest>'s manifest, or null. */
export function useImageManifest(): ImageManifest | null {
  return useContext(ImageManifestContext);
}

export { LpImageManifest as ImageManifestProvider };
