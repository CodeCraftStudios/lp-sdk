/** An error from the LocalPlug SEO site API. */
export class SiteApiError extends Error {
  /** HTTP status. */
  status?: number;
  /** The API's machine code (`payload.error`), e.g. "origin_not_allowed". */
  code?: string;
  /** The parsed JSON body, when there was one. */
  payload?: unknown;
  /** The server's Retry-After, in ms, when it sent one (429s). */
  retryAfterMs?: number;

  constructor(message: string, init: { status?: number; code?: string; payload?: unknown } = {}) {
    super(message);
    this.name = "SiteApiError";
    this.status = init.status;
    this.code = init.code;
    this.payload = init.payload;
  }
}

/** What to do about the errors people actually hit. */
export const ERROR_HINTS: Readonly<Record<string, string>> = Object.freeze({
  origin_not_allowed: "Add this domain to the key's allowed origins in the LocalPlug SEO dashboard.",
  secret_key_required: "Public keys are read-only. Do this call from your server with a secret site key.",
  key_revoked: "This site's key was revoked. Issue a new one from the dashboard.",
  module_not_enabled: "This capability isn't enabled for the platform yet.",
});
