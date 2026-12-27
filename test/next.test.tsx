// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { LpInsights, AnalyticsTracker } from "../src/next/index.js";
import { SiteClient } from "../src/index.js";
import { __setPathname } from "./stubs/next-navigation.js";
import { json, mockFetch, PUBLIC_KEY } from "./helpers.js";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

describe("LpInsights", () => {
  it("inits once and reports each App Router path change", () => {
    const init = vi.fn(() => ({ active: true }));
    const notifyRouteChange = vi.fn();
    const client = { insights: { init, notifyRouteChange } };
    const el = document.createElement("div");
    const root = createRoot(el);
    __setPathname("/");
    act(() => root.render(<LpInsights client={client} />));
    __setPathname("/flower");
    act(() => root.render(<LpInsights client={client} />));
    expect(init).toHaveBeenCalledTimes(1);
    expect(init).toHaveBeenCalledWith({ autoPageviews: false, autoClicks: true });
    expect(notifyRouteChange).toHaveBeenCalledTimes(2);
    expect(el.innerHTML).toBe("");
    act(() => root.unmount());
    expect(AnalyticsTracker).toBe(LpInsights);
  });

  it("never throws into the page", () => {
    const client = { insights: { init: () => { throw new Error("x"); }, notifyRouteChange: () => { throw new Error("y"); } } };
    const root = createRoot(document.createElement("div"));
    expect(() => act(() => root.render(<LpInsights client={client} />))).not.toThrow();
    act(() => root.unmount());
  });
});

describe("insights (browser)", () => {
  it("queues a pageview and click, flushes to /v1/site/insights with the public key", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const lps = new SiteClient({ key: PUBLIC_KEY, fetch, baseURL: "http://localhost:8000" });
    lps.insights.init({ autoPageviews: false, autoClicks: true, flushIntervalMs: 60_000 });
    lps.insights.notifyRouteChange("/flower");
    const button = document.createElement("button");
    button.textContent = "Order";
    document.body.appendChild(button);
    button.click();
    lps.insights.flush();
    await Promise.resolve();
    const call = calls.find((c) => c.url.startsWith("http://localhost:8000/v1/site/insights"));
    expect(call).toBeTruthy();
    const body = JSON.parse(String(call!.init.body));
    expect(body.events.map((e: any) => e.type)).toEqual(["session_start", "pageview", "click"]);
    expect(body.visitor_id).toMatch(/^v_/);
    lps.insights.destroy();
  });
});
