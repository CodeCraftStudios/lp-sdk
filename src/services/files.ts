/**
 * Files: this site's files plus the platform's shared pool. URLs are plain
 * public CDN URLs, safe for <img src> / <DashImage>.
 */
import type { Paged, SiteFile } from "../types.js";
import { queryString, type SiteTransport } from "./_shared.js";

export class FilesModule {
  constructor(private readonly client: SiteTransport) {}

  async list(
    query: {
      label?: string;
      /** Folder NAME or full path (e.g. "GALLERY"). */
      folder?: string;
      limit?: number;
      offset?: number;
    } = {}
  ): Promise<{ files: SiteFile[] } & Paged> {
    return this.client._fetch(`/v1/site/files${queryString(query)}`);
  }

  /** The file with this label, or null. */
  async get(label: string): Promise<SiteFile | null> {
    const { files } = await this.list({ label, limit: 1 });
    return files?.[0] ?? null;
  }

  /** Just the CDN URL for a label, or null. */
  async url(label: string): Promise<string | null> {
    const file = await this.get(label);
    return file?.url ?? null;
  }
}
