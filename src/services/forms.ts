/**
 * Forms: dashboard-built forms. Submission works with a PUBLIC key and is
 * validated against the form's own fields.
 */
import type { FormRecord } from "../types.js";
import { enc, type SiteTransport } from "./_shared.js";

export class FormsModule {
  constructor(private readonly client: SiteTransport) {}

  async get(formKey: string): Promise<{ form: FormRecord }> {
    return this.client._fetch(`/v1/site/forms/${enc(formKey)}`);
  }

  /** `meta` is page-known context (URL, session id, utm...); the server's own facts win. */
  async submit(
    formKey: string,
    values: Record<string, unknown>,
    { honeypot, meta }: { honeypot?: string; meta?: Record<string, unknown> } = {}
  ): Promise<{ created: true; id?: string }> {
    return this.client._fetch(`/v1/site/forms/${enc(formKey)}/submissions`, {
      method: "POST",
      body: JSON.stringify({ values, _hp: honeypot || "", meta: meta || {} }),
    });
  }
}
