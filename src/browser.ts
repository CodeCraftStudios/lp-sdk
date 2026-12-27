/**
 * The main entry as a browser bundle gets it (the "browser" export
 * condition). Identical API; the only difference is that this copy refuses a
 * secret key unconditionally, even where `window` is missing (web workers,
 * service workers), because anything resolved through this condition ships to
 * visitors.
 */
import { markBrowserBuild } from "./core/keys.js";

markBrowserBuild();

export * from "./index.js";
export { default } from "./index.js";
