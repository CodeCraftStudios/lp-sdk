/**
 * Just enough of Next.js' module types to compile lp-sdk/next with the bare
 * specifiers Next.js aliases ("next/navigation", "next/cache"). `next` has no
 * exports map, so NodeNext resolution would demand "next/navigation.js", which
 * is not what a Next app should be handed. No public declaration of
 * lp-sdk/next refers to these.
 */

declare module "next/navigation" {
  export function usePathname(): string;
}

declare module "next/cache" {
  export function revalidateTag(tag: string, profile?: unknown): void;
}
