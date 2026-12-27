/** Locations: the business name plus every store location's public details. */
import type { SiteFile, SiteLocation } from "../types.js";
import { labelOf, type SiteTransport } from "./_shared.js";

export class LocationsModule {
  constructor(private readonly client: SiteTransport) {}

  async get(): Promise<{ business_name: string; locations: SiteLocation[] }> {
    return this.client._fetch("/v1/site/locations");
  }

  /** Just the locations array; [] when nothing is filled in yet. */
  async list(): Promise<SiteLocation[]> {
    const { locations } = await this.get();
    return locations ?? [];
  }

  /** One file by its per-location label ("cover", "menu"), or null. */
  async getFile(label: string, locationId?: string): Promise<SiteFile | null> {
    const locations = await this.list();
    for (const location of locations) {
      if (locationId && location.id !== locationId) continue;
      const hit = (location.files ?? []).find((f) => labelOf(f) === label);
      if (hit) return hit;
    }
    return null;
  }

  async getFileUrl(label: string, locationId?: string): Promise<string | null> {
    const file = await this.getFile(label, locationId);
    return file ? file.url : null;
  }
}
