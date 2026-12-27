/**
 * Categories: the catalog's grouping tree. Each category carries its files
 * ("main", "hero", "hero_mobile", "og"; everything else is the gallery).
 */
import type { CategoryRecord, SiteFile } from "../types.js";
import { enc, labelOf, type SiteTransport } from "./_shared.js";

const RESERVED = new Set(["main", "hero", "hero_mobile", "og"]);

export class CategoriesModule {
  constructor(private readonly client: SiteTransport) {}

  /** Every active category (flat; nest via `parent`), by display_order. */
  async list(): Promise<CategoryRecord[]> {
    const { categories } = await this.client._fetch<{ categories?: CategoryRecord[] }>("/v1/site/categories");
    return categories ?? [];
  }

  /** One category by slug. 404s reject. */
  async get(slug: string): Promise<CategoryRecord> {
    const { category } = await this.client._fetch<{ category: CategoryRecord }>(`/v1/site/categories/${enc(slug)}`);
    return category;
  }

  /** The category's labeled file, or null. */
  async getFile(slug: string, label: string): Promise<SiteFile | null> {
    const category = await this.get(slug);
    return (category.files ?? []).find((f) => labelOf(f) === label) ?? null;
  }

  /** Every file WITHOUT a reserved label: the gallery. */
  async gallery(slug: string): Promise<SiteFile[]> {
    const category = await this.get(slug);
    return (category.files ?? []).filter((f) => !RESERVED.has(labelOf(f)));
  }
}
