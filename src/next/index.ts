/**
 * lp-sdk/next: Next.js App Router helpers. `next` is an optional peer
 * dependency; nothing else in lp-sdk imports it.
 *
 *   import { LpInsights, revalidateLocalPlug, LPS_CACHE_TAG } from "lp-sdk/next";
 */

export { LpInsights, AnalyticsTracker } from "./LpInsights.js";
export type { LpInsightsProps, InsightsClient } from "./LpInsights.js";

/** Every server GET the SDK makes in a production build is stored under this Next.js cache tag. */
export const LPS_CACHE_TAG = "localplugseo";

/**
 * Drop the cached LocalPlug SEO reads (Next's Data Cache), so the next render
 * fetches fresh content. Call it from your own route handler or server action
 * after a publish; protect that route yourself. With no argument it clears
 * the tag every SDK read carries; pass tags to clear only those.
 *
 * @example
 * // app/api/lps-revalidate/route.ts
 * import { revalidateLocalPlug } from "lp-sdk/next";
 * export async function POST(req: Request) {
 *   if (req.headers.get("authorization") !== `Bearer ${process.env.LPS_REVALIDATE_SECRET}`) {
 *     return new Response("unauthorized", { status: 401 });
 *   }
 *   await revalidateLocalPlug();
 *   return Response.json({ revalidated: true });
 * }
 */
export async function revalidateLocalPlug(tags: string[] = [LPS_CACHE_TAG]): Promise<string[]> {
  const { revalidateTag } = (await import("next/cache")) as unknown as {
    revalidateTag: (tag: string, profile?: unknown) => void;
  };
  for (const tag of tags) {
    // Next 16 expires the entry now with { expire: 0 }; older Next ignores the second argument.
    revalidateTag(tag, { expire: 0 });
  }
  return tags;
}
