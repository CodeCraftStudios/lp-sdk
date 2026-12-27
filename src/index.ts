/**
 * lp-sdk: the LocalPlug SEO site SDK.
 *
 *   import { SiteClient } from "lp-sdk";
 *
 * Browser-safe: it never reads a secret key from the environment, and it
 * refuses one in browser code. Server code that needs the secret key uses
 * `lp-sdk/server`.
 */

export {
  SiteClient,
  RATE_LIMIT_WINDOW_MS,
  RATE_LIMIT_ATTEMPTS,
  CACHE_REVALIDATE_SECONDS,
  LPS_CACHE_TAG,
} from "./client.js";
export { SiteClient as default } from "./client.js";
export { PLATFORM_SLUG, PLATFORM_NAME, DEFAULT_API_BASE, CDN_BASE, ENV } from "./core/config.js";
export { SiteApiError, ERROR_HINTS } from "./core/errors.js";
export { parseSiteKey, isSecretKey, isPublicKey, maskKey } from "./core/keys.js";
export type { ParsedSiteKey, SiteKeyKind, SiteKeyEnvironment } from "./core/keys.js";

export { LeadsModule } from "./services/leads.js";
export { CustomersModule } from "./services/customers.js";
export type { CustomerSubscribeData } from "./services/customers.js";
export { CategoriesModule } from "./services/categories.js";
export { ContentModule } from "./services/content.js";
export { FilesModule } from "./services/files.js";
export { FormsModule } from "./services/forms.js";
export { InsightsModule } from "./services/insights.js";
export { ProductsModule } from "./services/products.js";
export { LocationsModule } from "./services/locations.js";
export { GiveawaysModule, DealsModule } from "./services/giveaways.js";
export { KlaviyoModule, KLAVIYO_EVENTS } from "./services/klaviyo.js";

export type * from "./types.js";
