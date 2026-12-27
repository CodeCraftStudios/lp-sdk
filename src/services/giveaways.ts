/**
 * Giveaways and deals: the /deals-and-giveaways page's data. Both are LIVE
 * reads: never cached, because a five-minute-old card is a wrong answer.
 */
import type { DealCard, GiveawayCard, GiveawayEntry, GiveawayEntryResult, RecentWinner } from "../types.js";
import type { SiteTransport } from "./_shared.js";

export class GiveawaysModule {
  constructor(private readonly client: SiteTransport) {}

  async list(query: { entry_token?: string } = {}): Promise<{
    giveaways: GiveawayCard[];
    recent_winners: RecentWinner[];
    config: { brand_name: string; publish_line: string } | null;
  }> {
    const params = new URLSearchParams();
    if (query.entry_token) params.set("entry_token", query.entry_token);
    const qs = params.toString();
    return this.client._fetch(`/v1/site/giveaways${qs ? `?${qs}` : ""}`, { live: true });
  }

  /** Enter a giveaway. Idempotent: an already-entered person gets already_entered: true. */
  async enter(payload: GiveawayEntry): Promise<GiveawayEntryResult> {
    return this.client._fetch(`/v1/site/giveaways/enter`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }
}

export class DealsModule {
  constructor(private readonly client: SiteTransport) {}

  /** Live deals only, computed from timestamps at request time. */
  async list(): Promise<{ deals: DealCard[] }> {
    return this.client._fetch(`/v1/site/deals`, { live: true });
  }
}
