import type { RequestOptions } from "../types.js";

/** What a module needs from the client: one authenticated, paired request. */
export interface SiteTransport {
  _fetch<T = any>(path: string, options?: RequestOptions): Promise<T>;
}

/** `?a=1&b=2` from an object, skipping undefined/null/"" (as localplugseo-sdk did). */
export function queryString(query: Record<string, unknown> = {}): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") params.set(key, String(value));
  }
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

export const enc = encodeURIComponent;

export function labelOf(file: { metadata?: Record<string, unknown> | null } | null | undefined): string {
  const label = file?.metadata?.label;
  return typeof label === "string" ? label : "";
}
