/**
 * Data shapes the LocalPlug SEO site API returns. Ported unchanged from
 * localplugseo-sdk's index.d.ts so existing `import type { ... }` lines keep
 * compiling after the import rename.
 */

import type { SiteKeyEnvironment, SiteKeyKind } from "./core/keys.js";

export interface KlaviyoConfig {
  /**
   * The PUBLIC key / company id (six characters). Safe in the browser: it is
   * what Klaviyo's own signup forms ship in page source, and it can only add
   * to a list, never read one.
   */
  publicKey?: string;
  /** The list this brand subscribes entrants to. */
  listId?: string;
}

export interface RateLimitOptions {
  /**
   * How many times a GET is sent when the API answers 429 (first try
   * included). Default 4, as in localplugseo-sdk. 1 = never retry, which is
   * what a site with its own server-side rate limiting wants.
   */
  attempts?: number;
  /** How long to wait when the API sends no Retry-After. Default 61000 ms. */
  windowMs?: number;
}

export interface SiteClientOptions {
  /**
   * The site key. Defaults to NEXT_PUBLIC_LPS_SITE_KEY. A secret key is
   * refused in browser code; on the server prefer `lp-sdk/server`.
   */
  key?: string;
  /** Override the API host. Default NEXT_PUBLIC_LPS_API_URL, else https://api.localplugseo.com. */
  baseURL?: string;
  /** This brand's OWN Klaviyo account. Every site has its own. */
  klaviyo?: KlaviyoConfig;
  /** 429 handling for GETs. */
  rateLimit?: RateLimitOptions;
  /** A fetch implementation (tests, custom agents). Default: the global fetch. */
  fetch?: typeof fetch;
}

/** Per-request options the modules pass down. */
export interface RequestOptions extends Omit<RequestInit, "headers"> {
  headers?: Record<string, string>;
  /** Never cached, on any environment (giveaways, deals). */
  live?: boolean;
  /** Extra Next.js cache tags (server GETs in production). */
  tags?: string[];
}

/** The person, as the entry form collected them. */
export interface KlaviyoPerson {
  email: string;
  first_name?: string;
  phone?: string;
  date_of_birth?: string;
  sms_consent?: boolean;
  /** Brand name and domain, for the flow templates. */
  brand?: string;
  site?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
  /** Anything else to set as a profile property. */
  properties?: Record<string, unknown>;
}

export interface SiteWhoami {
  site: { id: string; name: string; domain: string };
  customer: string | null;
  platform: { slug: string; name: string };
  key: { kind: SiteKeyKind; environment: SiteKeyEnvironment };
  modules: string[];
}

export interface ContentRecord {
  id: string;
  type: string;
  status: string;
  data: {
    slug?: string;
    site?: string;
    section?: string;
    title?: string;
    body?: string;
    image_url?: string;
    extra?: unknown;
    [key: string]: unknown;
  };
  /** Files-library rows stamped to this row, when the API sends them. */
  files?: SiteFile[];
  created_at: string;
  updated_at: string;
}

export interface SiteFile {
  id: string;
  name: string;
  /** Platform-wide unique handle (may be ""). Per-location labels live in metadata.label. */
  label: string;
  url: string;
  content_type: string;
  size_bytes: number;
  alt: string;
  /** Key-value stamps, e.g. { location: "loc_...", label: "cover" }. */
  metadata: Record<string, unknown>;
  customer: string | null;
  website_record: string | null;
  created_at: string | null;
  /** Blur-up placeholder + responsive WebP variants, when generated. */
  lqip?: string | null;
  variants_ready?: boolean;
  variants?: Record<string, { width: number; url: string }[]>;
  width?: number;
  height?: number;
  [key: string]: unknown;
}

export interface FormField {
  name: string;
  label?: string;
  type?: string;
  required?: boolean;
  options?: unknown[];
  [key: string]: unknown;
}

export interface FormRecord {
  id: string;
  type: string;
  status: string;
  data: {
    key?: string;
    name?: string;
    site?: string;
    fields?: FormField[];
    success_message?: string;
    [key: string]: unknown;
  };
  created_at: string;
  updated_at: string;
}

export interface ProductImage {
  url: string;
  alt?: string;
  [key: string]: unknown;
}

export interface ProductVariantOption {
  name: string;
  /** Absent/null means the product's base price applies. */
  price?: number | null;
  /** Optional option-specific image URL (e.g. a flavor shot). */
  image?: string;
  [key: string]: unknown;
}

export interface ProductVariant {
  /** e.g. "Size", "Flavor". */
  label: string;
  options: ProductVariantOption[];
}

export interface ProductRecord {
  id: string;
  type: string;
  /** Only "active" products are ever served to a site. */
  status: string;
  data: {
    slug?: string;
    site?: string;
    project?: string;
    name?: string;
    category?: string;
    price?: number | string;
    compare_at_price?: number | string;
    description?: string;
    /** The hero shot: lead with this, fall back to images[0]. */
    main_image?: ProductImage | null;
    images?: ProductImage[];
    variants?: ProductVariant[];
    [key: string]: unknown;
  };
  created_at: string;
  updated_at: string;
}

export interface Paged {
  total: number;
  limit: number;
  offset: number;
}

export interface SiteLocation {
  /** Stable location id: what its files are keyed by. */
  id: string;
  /** Everything about the location, dashboard-authored (name, address, phone, hours, ...). */
  metadata: Record<string, unknown>;
  /** This location's files (photos, menus) from the Files library. */
  files: SiteFile[];
}

/** A stored marketing touch: where the visitor came from. */
export interface AttributionTouch {
  source?: string;
  medium?: string;
  campaign?: string;
  term?: string;
  content?: string;
  referrer?: string;
  /** Full landing URL of the touch. */
  landing?: string;
  /** ISO timestamp the touch was captured. */
  at?: string;
}

export interface Attribution {
  ft: AttributionTouch;
  lt: AttributionTouch;
}

export interface InsightsInitOptions {
  /** Fire pageviews automatically (history patching). Default true. */
  autoPageviews?: boolean;
  /** Capture clicks on links/buttons/[data-track]. Default true. */
  autoClicks?: boolean;
  /** Buffer flush cadence in ms. Default 8000. */
  flushIntervalMs?: number;
}

export interface GiveawayCard {
  id: string;
  prize_title: string;
  prize_description: string;
  prize_image_url: string;
  category_url: string;
  opens_at: string;
  closes_at: string;
  announce_at: string;
  closes_at_human: string;
  announce_at_human: string;
  /** scheduled | open | closed | announced | cancelled, computed server-side. */
  state: string;
  /** True when the entry_token passed to list() has an entry on this card. */
  entered: boolean;
  /** How many people this giveaway picks. */
  winner_count: number;
  /** Every announced winner, first names only, in draw order. */
  winner_first_names: string[];
  /** @deprecated Read `winner_first_names`. */
  winner_first_name: string | null;
  sort_order: number;
}

export interface RecentWinner {
  name: string;
  prize_title: string;
  awarded_on: string;
}

export interface DealCard {
  id: string;
  title: string;
  description: string;
  image_url: string;
  link_url: string;
  terms: string;
  /** Empty = valid at all locations. */
  location_ids: string[];
  starts_at: string;
  ends_at: string | null;
  /** "Ends Sunday", or "" for an ongoing deal. */
  ends_human: string;
}

export interface GiveawayEntry {
  giveaway_id: string;
  entry_token?: string;
  first_name?: string;
  email?: string;
  phone?: string;
  /** YYYY-MM-DD */
  date_of_birth?: string;
  sms_consent?: boolean;
  /** Honeypot: leave empty. */
  hp_url?: string;
  /** @deprecated Old name for `hp_url`; still read by the API. */
  company_website?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
}

export interface GiveawayEntryResult {
  ok: boolean;
  state?: string;
  already_entered?: boolean;
  entry_token?: string;
  announce_at_human?: string;
  error?: string;
  message?: string;
}

export interface CategoryRecord {
  id: string;
  type: string;
  /** Only "active" categories are ever served to a site. */
  status: string;
  data: {
    slug?: string;
    site?: string;
    project?: string;
    /** Parent category RECORD ID ("" / absent = root). */
    parent?: string;
    name?: string;
    navbar_name?: string;
    short_description?: string;
    /** Rich HTML: the category page's body copy. */
    description?: string;
    /** {title, description, keywords, schema}: the page's meta tags. */
    seo?: Record<string, unknown>;
    custom_fields?: Record<string, unknown>;
    display_order?: number;
    show_in_home?: boolean;
    [key: string]: unknown;
  };
  /** The category's images ("main", "hero", "hero_mobile", "og"; unlabeled = gallery). */
  files: SiteFile[];
  created_at: string;
  updated_at: string;
}
