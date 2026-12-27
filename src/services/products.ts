/** Products: the display-only catalog. Only ACTIVE products are served. */
import type { Paged, ProductRecord } from "../types.js";
import { enc, queryString, type SiteTransport } from "./_shared.js";

export class ProductsModule {
  constructor(private readonly client: SiteTransport) {}

  async list(query: { category?: string; limit?: number; offset?: number } = {}): Promise<{ products: ProductRecord[] } & Paged> {
    return this.client._fetch(`/v1/site/products${queryString(query)}`);
  }

  /** One product by slug. Site-specific beats shared. */
  async get(slug: string): Promise<{ product: ProductRecord }> {
    return this.client._fetch(`/v1/site/products/${enc(slug)}`);
  }

  /** The product's data, or null on 404 instead of a throw. */
  async data(slug: string): Promise<ProductRecord["data"] | null> {
    try {
      const { product } = await this.get(slug);
      return product?.data ?? null;
    } catch (err: any) {
      if (err?.status === 404) return null;
      throw err;
    }
  }
}
