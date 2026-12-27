/**
 * Leads: the site's contact form, delivered into the LocalPlug SEO inbox.
 * Works with a PUBLIC key; validated, throttled per IP and honeypotted.
 */
import type { SiteTransport } from "./_shared.js";

export class LeadsModule {
  constructor(private readonly client: SiteTransport) {}

  /** Submit a lead. `honeypot` is your hidden field's value. */
  async submit(data: Record<string, unknown>, { honeypot }: { honeypot?: string } = {}): Promise<{ created: true; id?: string }> {
    return this.client._fetch("/v1/site/leads", {
      method: "POST",
      body: JSON.stringify({ data, _hp: honeypot || "" }),
    });
  }
}
