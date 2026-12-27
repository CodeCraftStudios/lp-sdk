"use client";

/**
 * <LpInsights client={lps} />: first-party analytics for an App Router site,
 * in one line of the root layout. It is the AnalyticsTracker component every
 * LocalPlug site copied by hand, shipped once:
 *
 *   import { LpInsights } from "lp-sdk/next";
 *   <body>{children}<LpInsights client={lps} /></body>
 *
 * Starts insights once (clicks on, history-patched pageviews off) and fires a
 * pageview on every App Router path change. Renders nothing. Use the PUBLIC key.
 */

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import type { InsightsInitOptions } from "../types.js";

/** Anything with `insights` (a SiteClient). */
export interface InsightsClient {
  insights: {
    init(options?: InsightsInitOptions): { active: boolean };
    notifyRouteChange(path?: string): void;
  };
}

export interface LpInsightsProps {
  client: InsightsClient | null | undefined;
  /** Passed to insights.init. Default { autoPageviews: false, autoClicks: true }. */
  options?: InsightsInitOptions;
}

export function LpInsights({ client, options }: LpInsightsProps): null {
  const pathname = usePathname();
  useEffect(() => {
    try {
      client?.insights.init({ autoPageviews: false, autoClicks: true, ...(options || {}) });
    } catch {
      /* analytics never breaks a page */
    }
    // Start once per client.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client]);
  useEffect(() => {
    try {
      client?.insights.notifyRouteChange();
    } catch {
      /* analytics never breaks a page */
    }
  }, [client, pathname]);
  return null;
}

/** The old hand-written component's name. */
export const AnalyticsTracker = LpInsights;

export default LpInsights;
