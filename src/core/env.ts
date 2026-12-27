/**
 * Runtime probes. Every check is guarded so the SDK can be imported in Node,
 * the browser, edge runtimes and React Server Components without touching a
 * global that does not exist there. Nothing here runs at import time.
 */

export const isBrowser = (): boolean =>
  typeof window !== "undefined" && typeof document !== "undefined";

export const isServer = (): boolean => !isBrowser();

/**
 * A server-side environment variable, read dynamically. Never use this for a
 * NEXT_PUBLIC_* name: Next.js only inlines those into the browser bundle when
 * the member expression is written out literally (see config.ts).
 */
export function readEnv(name: string): string | undefined {
  try {
    if (typeof process === "undefined" || !process.env) return undefined;
    const value = process.env[name];
    return typeof value === "string" && value.trim() !== "" ? value.trim() : undefined;
  } catch {
    return undefined;
  }
}

export function isProduction(): boolean {
  try {
    return typeof process !== "undefined" && process.env?.NODE_ENV === "production";
  } catch {
    return false;
  }
}
