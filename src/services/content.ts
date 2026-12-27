/**
 * Content: managed copy edited in the dashboard. Site-specific rows beat
 * shared ones under the same slug.
 */
import type { ContentRecord, Paged } from "../types.js";
import { enc, queryString, type SiteTransport } from "./_shared.js";

export class ContentModule {
  constructor(private readonly client: SiteTransport) {}

  async list(query: { section?: string; limit?: number; offset?: number } = {}): Promise<{ content: ContentRecord[] } & Paged> {
    return this.client._fetch(`/v1/site/content${queryString(query)}`);
  }

  /** One row by slug. 404s reject. */
  async get(slug: string): Promise<{ content: ContentRecord }> {
    return this.client._fetch(`/v1/site/content/${enc(slug)}`);
  }

  /** The row's data, or null on a 404 instead of a throw. */
  async data(slug: string): Promise<ContentRecord["data"] | null> {
    try {
      const { content } = await this.get(slug);
      return content?.data ?? null;
    } catch (err: any) {
      if (err?.status === 404) return null;
      throw err;
    }
  }
}
