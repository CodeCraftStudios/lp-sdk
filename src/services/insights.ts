/**
 * Insights: first-party analytics for a LocalPlug SEO site. Ported from
 * localplugseo-sdk unchanged in behaviour.
 *
 * Browser-only (every method no-ops on the server) and silent on every
 * failure. Works with the PUBLIC key. A persistent visitor id carries
 * first-touch + last-touch UTM attribution across the journey.
 *
 * Nothing touches window, document or storage until a method is called.
 */
import type { Attribution, AttributionTouch, InsightsInitOptions } from "../types.js";

const VISITOR_KEY = "lps_vid";
const SESSION_KEY = "lps_ses";
const ATTR_KEY = "lps_attr";
const SESSION_IDLE_MS = 30 * 60 * 1000;

export interface InsightsHost {
  key: string;
  baseURL: string;
  _fetchImpl?: typeof fetch;
}

type QueuedEvent = Record<string, unknown> & { type: string; ts: number };

const hasWindow = () => typeof window !== "undefined";

export class InsightsModule {
  private _queue: QueuedEvent[] = [];
  private _started = false;
  private _flushTimer: ReturnType<typeof setInterval> | null = null;
  private _lastPath: string | null = null;
  private _visitorId = "";
  private _sessionId = "";
  private _opts: Required<InsightsInitOptions> = { autoPageviews: true, autoClicks: true, flushIntervalMs: 8000 };
  private _onPageHide: () => void;

  constructor(private readonly client: InsightsHost) {
    this._onClick = this._onClick.bind(this);
    this._onHide = this._onHide.bind(this);
    this._onPageHide = () => this.flush(true);
  }

  /** Start collecting. Idempotent; no-op on the server. */
  init(options: InsightsInitOptions = {}): { active: boolean } {
    if (!hasWindow()) return { active: false };
    if (this._started) return { active: true };
    this._opts = { ...this._opts, ...options };
    this._started = true;

    this._ensureVisitor();
    const isNewSession = this._ensureSession();
    this._resolveAttribution();
    if (isNewSession) this._enqueue("session_start", {});

    if (this._opts.autoPageviews) {
      this._lastPath = this._currentPath();
      this.pageview();
      this._patchHistory();
    }
    if (this._opts.autoClicks && typeof document !== "undefined") {
      document.addEventListener("click", this._onClick, true);
    }
    document.addEventListener("visibilitychange", this._onHide);
    window.addEventListener("pagehide", this._onPageHide);
    this._flushTimer = setInterval(() => this.flush(), this._opts.flushIntervalMs);
    return { active: true };
  }

  /** Stop collecting, remove listeners, flush what's buffered. */
  destroy(): void {
    if (!this._started) return;
    this._started = false;
    if (this._flushTimer) clearInterval(this._flushTimer);
    if (typeof document !== "undefined") {
      document.removeEventListener("click", this._onClick, true);
      document.removeEventListener("visibilitychange", this._onHide);
    }
    if (hasWindow()) window.removeEventListener("pagehide", this._onPageHide);
    this.flush(true);
  }

  pageview(path?: string): void {
    if (!hasWindow()) return;
    const p = path || this._currentPath();
    this._enqueue("pageview", {
      path: p,
      url: window.location.href,
      referrer: document.referrer || "",
      title: document.title || "",
    });
  }

  track(name: string, props: Record<string, unknown> = {}): void {
    if (!name) return;
    this._enqueue("custom", {
      name: String(name),
      path: this._currentPath(),
      props: props && typeof props === "object" ? props : {},
    });
  }

  /** Record a goal completion (lead sent, booking made...). */
  conversion(value?: number, props: Record<string, unknown> = {}): void {
    this._enqueue("custom", {
      name: (props && (props.name as string)) || "conversion",
      path: this._currentPath(),
      props: {
        ...(props && typeof props === "object" ? props : {}),
        ...(typeof value === "number" ? { value } : {}),
      },
    });
    this.flush();
  }

  /** App Router hook: fires a pageview when the path actually changed. */
  notifyRouteChange(path?: string): void {
    if (!hasWindow()) return;
    const next = path || this._currentPath();
    if (next === this._lastPath) return;
    this._lastPath = next;
    this._resolveAttribution();
    this.pageview(next);
  }

  getVisitorId(): string {
    this._ensureVisitor();
    return this._visitorId || "";
  }

  getSessionId(): string {
    this._ensureSession();
    return this._sessionId || "";
  }

  getAttribution(): Attribution {
    return this._readAttr() || { ft: {}, lt: {} };
  }

  attributionForOrder(): { visitor_id: string; session_id: string; ft: AttributionTouch; lt: AttributionTouch } {
    const attr = this.getAttribution();
    return {
      visitor_id: this.getVisitorId(),
      session_id: this.getSessionId(),
      ft: attr.ft || {},
      lt: attr.lt || {},
    };
  }

  // ---- identity + attribution -------------------------------------------

  private _ensureVisitor(): void {
    if (this._visitorId || !hasWindow()) return;
    let id = this._safeGet("local", VISITOR_KEY);
    if (!id) {
      id = "v_" + this._rand();
      this._safeSet("local", VISITOR_KEY, id);
    }
    this._visitorId = id;
  }

  private _ensureSession(): boolean {
    if (!hasWindow()) return false;
    const now = Date.now();
    const raw = this._safeGet("session", SESSION_KEY) || this._safeGet("local", SESSION_KEY);
    let parsed: { id?: string; ts?: number } | null = null;
    try {
      parsed = raw ? JSON.parse(raw) : null;
    } catch {
      parsed = null;
    }
    let isNew = false;
    if (!parsed || !parsed.id || now - (parsed.ts || 0) > SESSION_IDLE_MS) {
      parsed = { id: "s_" + this._rand(), ts: now };
      isNew = true;
    } else {
      parsed.ts = now;
    }
    this._sessionId = parsed.id as string;
    const serialized = JSON.stringify(parsed);
    this._safeSet("local", SESSION_KEY, serialized);
    this._safeSet("session", SESSION_KEY, serialized);
    return isNew;
  }

  private _touchSession(): void {
    if (!this._sessionId) return;
    const serialized = JSON.stringify({ id: this._sessionId, ts: Date.now() });
    this._safeSet("local", SESSION_KEY, serialized);
    this._safeSet("session", SESSION_KEY, serialized);
  }

  private _resolveAttribution(): void {
    if (!hasWindow()) return;
    const touch = this._currentTouch();
    const stored = this._readAttr() || { ft: {}, lt: {} };
    if (!stored.ft || !stored.ft.at) stored.ft = touch;
    if (touch.source) stored.lt = touch;
    else if (!stored.lt || !stored.lt.at) stored.lt = touch;
    this._writeAttr(stored);
  }

  private _currentTouch(): AttributionTouch {
    const params = new URLSearchParams(window.location.search);
    const utmSource = params.get("utm_source") || "";
    const utmMedium = params.get("utm_medium") || "";
    const referrer = document.referrer || "";
    let source = utmSource;
    let medium = utmMedium;
    if (!source && referrer) {
      try {
        const refHost = new URL(referrer).hostname;
        if (refHost && refHost !== window.location.hostname) {
          source = refHost.replace(/^www\./, "");
          medium = medium || "referral";
        }
      } catch {
        /* malformed referrer */
      }
    }
    return {
      source,
      medium,
      campaign: params.get("utm_campaign") || "",
      term: params.get("utm_term") || "",
      content: params.get("utm_content") || "",
      referrer,
      landing: window.location.href,
      at: new Date().toISOString(),
    };
  }

  // ---- click capture ----------------------------------------------------

  private _onClick(e: Event): void {
    try {
      const el = e.target as Element | null;
      const target = el?.closest?.("a, button, [role=button], [data-track], input[type=submit], input[type=button]") as
        | (HTMLElement & { value?: string })
        | null;
      if (!target) return;
      if (target.closest("[data-no-track]")) return;

      const tag = (target.tagName || "").toLowerCase();
      const href = target.getAttribute?.("href") || "";
      const explicit = target.getAttribute?.("data-track") || "";
      const text = (target.innerText || target.value || target.getAttribute?.("aria-label") || "").trim().slice(0, 200);

      let outbound = false;
      if (href && /^https?:\/\//i.test(href)) {
        try {
          outbound = new URL(href, window.location.href).hostname !== window.location.hostname;
        } catch {
          /* ignore */
        }
      }
      this._enqueue("click", {
        name: explicit || text || href || tag,
        path: this._currentPath(),
        el: { tag, text, href, id: target.id || "", outbound },
      });
      if (outbound) this.flush(true);
    } catch {
      /* never let analytics throw into a click handler */
    }
  }

  // ---- queue + flush ----------------------------------------------------

  private _enqueue(type: string, fields: Record<string, unknown>): void {
    if (!hasWindow()) return;
    this._touchSession();
    this._queue.push({ type, ts: Date.now(), session_id: this._sessionId, ...fields });
    if (this._queue.length >= 25) this.flush();
  }

  private _onHide(): void {
    if (typeof document !== "undefined" && document.visibilityState === "hidden") this.flush(true);
  }

  /**
   * Send buffered events: sendBeacon when leaving the page (it cannot set
   * headers, so the PUBLIC key rides in ?k=), else fetch with keepalive.
   * Silent on every failure.
   */
  flush(useBeacon = false): void {
    if (!hasWindow() || this._queue.length === 0) return;
    const events = this._queue.splice(0, this._queue.length);
    const envelope = {
      visitor_id: this.getVisitorId(),
      session_id: this.getSessionId(),
      attribution: this.getAttribution(),
      device: this._device(),
      events,
    };
    const url = `${this.client.baseURL}/v1/site/insights?k=${encodeURIComponent(this.client.key || "")}`;
    const payload = JSON.stringify(envelope);
    try {
      if (useBeacon && typeof navigator !== "undefined" && navigator.sendBeacon) {
        const ok = navigator.sendBeacon(url, new Blob([payload], { type: "application/json" }));
        if (ok) return;
      }
      const doFetch = this.client._fetchImpl || fetch;
      doFetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Site-Key": this.client.key },
        body: payload,
        keepalive: true,
      }).catch(() => {
        this._queue.unshift(...events);
      });
    } catch {
      this._queue.unshift(...events);
    }
  }

  // ---- env helpers ------------------------------------------------------

  private _currentPath(): string {
    if (!hasWindow()) return "";
    return window.location.pathname + window.location.search;
  }

  private _patchHistory(): void {
    const fire = () => setTimeout(() => this.notifyRouteChange(), 0);
    const origPush = history.pushState.bind(history);
    const origReplace = history.replaceState.bind(history);
    history.pushState = (...a: Parameters<History["pushState"]>) => {
      origPush(...a);
      fire();
    };
    history.replaceState = (...a: Parameters<History["replaceState"]>) => {
      origReplace(...a);
      fire();
    };
    window.addEventListener("popstate", fire);
  }

  private _device(): Record<string, string> {
    if (typeof navigator === "undefined") return {};
    const ua = navigator.userAgent || "";
    let type = "desktop";
    if (/Mobi|Android|iPhone|iPod/i.test(ua)) type = "mobile";
    else if (/iPad|Tablet/i.test(ua)) type = "tablet";
    let browser = "other";
    if (/Edg\//.test(ua)) browser = "Edge";
    else if (/OPR\/|Opera/.test(ua)) browser = "Opera";
    else if (/Chrome\//.test(ua)) browser = "Chrome";
    else if (/Safari\//.test(ua) && !/Chrome/.test(ua)) browser = "Safari";
    else if (/Firefox\//.test(ua)) browser = "Firefox";
    let os = "other";
    if (/Windows/.test(ua)) os = "Windows";
    else if (/Mac OS X/.test(ua)) os = "macOS";
    else if (/Android/.test(ua)) os = "Android";
    else if (/iPhone|iPad|iPod/.test(ua)) os = "iOS";
    else if (/Linux/.test(ua)) os = "Linux";
    const screen = hasWindow() && window.screen ? `${window.screen.width}x${window.screen.height}` : "";
    return { type, browser, os, screen };
  }

  private _rand(): string {
    return Math.random().toString(36).slice(2) + Date.now().toString(36);
  }

  private _readAttr(): Attribution | null {
    try {
      return JSON.parse(this._safeGet("local", ATTR_KEY) || "null");
    } catch {
      return null;
    }
  }

  private _writeAttr(obj: Attribution): void {
    this._safeSet("local", ATTR_KEY, JSON.stringify(obj));
  }

  private _store(kind: "local" | "session"): Storage | null {
    try {
      return kind === "local" ? window.localStorage : window.sessionStorage;
    } catch {
      return null;
    }
  }

  private _safeGet(kind: "local" | "session", k: string): string | null {
    try {
      return this._store(kind)?.getItem(k) ?? null;
    } catch {
      return null;
    }
  }

  private _safeSet(kind: "local" | "session", k: string, v: string): void {
    try {
      this._store(kind)?.setItem(k, v);
    } catch {
      /* private mode / disabled storage */
    }
  }
}

export default InsightsModule;
