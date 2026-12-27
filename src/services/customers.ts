/**
 * Customers: email capture (newsletter, loyalty, checkout). Upserts by email.
 * Works with a PUBLIC key.
 */
import type { SiteTransport } from "./_shared.js";

export interface CustomerSubscribeData {
  email: string;
  name?: string;
  phone?: string;
  /** Defaults to the site's domain server-side; pass one to segment. */
  source?: string;
  /** Free-form context: page, tags, consent copy shown, anything. */
  meta?: Record<string, unknown>;
}

export class CustomersModule {
  constructor(private readonly client: SiteTransport) {}

  /** created: false means the address was already on the list and got refreshed. */
  async subscribe(data: CustomerSubscribeData, { honeypot }: { honeypot?: string } = {}): Promise<{ created: boolean; id?: string }> {
    return this.client._fetch("/v1/site/customers", {
      method: "POST",
      body: JSON.stringify({ data, _hp: honeypot || "" }),
    });
  }
}
