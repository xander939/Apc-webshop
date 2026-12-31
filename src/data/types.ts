export type ProductImage = {
  /** Path a future backend or CDN can serve. Kept even when the file is not bundled. */
  src: string;
  /** Current original photo on the live shop. Used until a backend or CDN serves `src`. */
  sourceUrl?: string;
  alt: string;
  role: "primary" | "gallery";
};

export type StockStatus = "in_stock" | "order" | "unknown";

/** Per-store stock. Omit the map, or a store, until a stock API fills it. */
export type StoreStock = {
  status: StockStatus;
  quantity: number | null;
  label: string;
  /** True while the shop is showing the preview fallback, not a counted quantity. */
  mock?: boolean;
};

export type Product = {
  id: string;
  slug: string;
  name: string;
  sku: string;
  priceCents: number | null;
  compareAtPriceCents: number | null;
  currency: "EUR";
  vatIncluded: boolean;
  description: string[];
  images: ProductImage[];
  imageStatus: "migrated" | "missing";
  /** AI lifestyle render. When set, listings and the product page use it as the main image. */
  renderImage: string | null;
  /** Smaller WebP of the same render, used on cards, search, and gallery thumbnails. */
  renderThumb?: string | null;
  categorySlugs: string[];
  breadcrumb: { name: string; slug: string }[];
  shopPosition: number;
  sourceUrl: string;
  /**
   * Stock per store id. Missing entries use the preview fallback in site.pickup
   * ("Op voorraad") until a stock API writes real quantities.
   */
  stockByStore?: Record<string, StoreStock>;
};

export type Category = {
  slug: string;
  name: string;
  parentSlug: string | null;
  childSlugs: string[];
  productSlugs: string[];
  image: string | null;
  inNavigation: boolean;
};

export type Catalog = {
  schemaVersion: number;
  generatedFrom: string;
  currency: "EUR";
  locale: "nl-BE";
  categories: Category[];
  products: Product[];
  shopOrder: string[];
};

export type Store = {
  id: string;
  name: string;
  street: string;
  postalCode: string;
  city: string;
  note?: string;
  phone: string;
  phoneHref: string;
  email: string;
  hours: { days: string; hours: string }[];
};

export type SiteContent = {
  schemaVersion: number;
  brand: {
    name: string;
    legalName: string;
    slogan: string;
    subslogan: string;
    vat: string;
    logo: string;
  };
  contact: {
    company: string;
    street: string;
    postalCode: string;
    city: string;
    vat: string;
    facebook: string;
    instagram: string;
    apiNetwork: string;
  };
  stores: Store[];
  highlights: {
    id: string;
    title: string;
    text: string;
    href: string;
    image: string | null;
  }[];
  promises: { title: string; href: string }[];
  footerNote: string;
  copy: {
    homeLead: string;
    homeWelcome: string;
    searchPlaceholder: string;
    specialism: string;
    pickup: string;
    freeShippingLabel: string;
    contactTitle: string;
    rentalUrl: string;
    returnsDocument: string;
    loginLabel: string;
  };
  home: {
    usps: { title: string; text: string; href: string }[];
    featuredCategories: { slug: string; label: string }[];
    dealTitle: string;
    storesTitle: string;
  };
  commerce: {
    freeShippingFromCents: number;
    freeShippingConfigurable: boolean;
    freeShippingNote: string;
    pickupLabel: string;
    standardDeliveryCents: number;
    cartAddOnMaxCents: number;
  };
  login: {
    title: string;
    intro: string;
    previewNote: string;
  };
  newsletter: NewsletterConfig;
  deal: DealConfig;
  monthlyCampaigns: MonthlyCampaignConfig;
  campaigns: CampaignConfig;
  /** Percent off items that were added as part of a bundle. Null means no bundle discount. */
  bundleDiscountPercent: number | null;
  bundles: BundleConfig[];
  merchandising: MerchandisingConfig;
  account: AccountConfig;
  alerts: AlertConfig;
  loyalty: LoyaltyConfig;
  reviews: ReviewsConfig;
  pickup: PickupConfig;
  rental: RentalConfig;
  montage: MontageConfig;
  appointments: AppointmentConfig;
  seo: SeoConfig;
  integrations: IntegrationConfig;
  pages: Record<string, string>;
  media: Record<string, string>;
  migration: {
    productCount: number;
    categoryCount: number;
    productsWithoutImage: string[];
    productsWithoutDescription: string[];
    notes: string[];
  };
};

export type NewsletterSource = "home" | "footer" | "popup" | "deal" | "campaign";

export type NewsletterConfig = {
  title: string;
  text: string;
  button: string;
  footerTitle: string;
  welcomeDiscountCents: number | null;
  welcomeMessage: string;
  previewNote: string;
  dealSignupTitle: string;
  dealSignupButton: string;
  popup: {
    enabled: boolean;
    delayMs: number;
    exitIntent: boolean;
    title: string;
    text: string;
    storageKey: string;
  };
};

export type DealConfig = {
  highlightId: string;
  endsAt: string | null;
  countdownPreview: boolean;
  countdownNote: string;
};

export type MonthlyCampaign = {
  id: string;
  /** Calendar months this campaign covers, 1–12. July and August can share one item. */
  months: number[];
  title: string;
  /** One-line description of the action. */
  description: string;
  /** Closest catalog category. Null when the shop should fall back to search. */
  categorySlug: string | null;
  /** Used when `categorySlug` is missing or not in the catalog. */
  searchQuery: string | null;
  /** Extra catalog search terms. The shop filter unions these with `searchQuery`. */
  searchTerms?: string[];
  /**
   * Simple percentage off every product in this campaign's selection.
   * Null when the action is not a percentage, such as free montage or 3-for-2.
   */
  discountPercent: number | null;
  enabled: boolean;
};

export type MonthlyCampaignConfig = {
  label: string;
  ctaLabel: string;
  /** Internal note. Kept in the data and not displayed. */
  exampleNote: string;
  /** Internal flag. Campaign discounts are still examples while this is true. */
  discountsAreExamples: boolean;
  /**
   * When set to 1–12, the band shows that month instead of the current month.
   * Null follows the visitor's calendar month.
   */
  overrideMonth: number | null;
  items: MonthlyCampaign[];
};

export type Campaign = {
  id: string;
  slug: string;
  season: string;
  title: string;
  text: string;
  startsOn: string;
  endsOn: string;
  enabled: boolean;
  image: string | null;
  productSlugs: string[];
  categorySlugs: string[];
};

export type CampaignConfig = {
  /** When set, this campaign id wins over the date range. */
  forcedId: string | null;
  items: Campaign[];
};

export type BundleConfig = {
  id: string;
  slug: string;
  title: string;
  text: string;
  campaignId: string | null;
  productSlugs: string[];
  /** Placeholder. Null means no bundle discount is applied. */
  discountCents: number | null;
  discountNote: string;
};

export type FrequentlyBoughtRule = {
  id: string;
  matchCategorySlugs: string[];
  companionSlugs: string[];
  note: string;
};

export type MerchandisingConfig = {
  frequentlyBoughtTogether: FrequentlyBoughtRule[];
  cartAddOnSlugs: string[];
  cartUpsell: CartUpsellConfig;
};

/** Cart click-through suggestions. `source: "orders"` reads `orderPairs` once real order data is written. */
export type CartUpsellConfig = {
  enabled: boolean;
  source: "rules" | "orders";
  title: string;
  addLabel: string;
  addedLabel: string;
  continueLabel: string;
  closeLabel: string;
  afterAddText: string;
  afterAddLabel: string;
  storageKey: string;
  maxSuggestions: number;
  orderPairs: { productSlug: string; companionSlugs: string[] }[];
};

export type AccountConfig = {
  title: string;
  intro: string;
  previewNote: string;
  checkoutLabel: string;
  benefits: string[];
};

export type AlertConfig = {
  stockLabel: string;
  priceLabel: string;
  stockNote: string;
  previewNote: string;
};

/** Prepared for a later loyalty programme. The shop does not render this yet. */
export type LoyaltyConfig = {
  visible: boolean;
  programName: string;
  pointsPerEuro: number | null;
  redemptionNote: string;
};

export type IntegrationConfig = {
  newsletter: { provider: "preview" | "mailchimp" | "brevo"; listId: string | null };
  alerts: { provider: "preview" | "api" };
  accounts: { provider: "preview" | "api" };
  promotions: { source: "site-json" | "api" };
  orders: { provider: "preview" | "api" };
  reviews: { provider: "site-json" | "google-places" };
  pickupNotice: { provider: "preview" | "api" };
  appointments: { provider: "preview" | "api" };
  stock: { provider: "preview" | "api" };
  analytics: { provider: "preview" | "api" };
};

export type PickupConfig = {
  storeLegend: string;
  chooseStoreHint: string;
  headerPrefix: string;
  inStockLabel: string;
  readyTomorrow: string;
  readyOn: string;
  orderNote: string;
  storageKey: string;
};

export type RentalConfig = {
  title: string;
  text: string;
  button: string;
  url: string;
  categorySlugs: string[];
};

export type MontageConfig = {
  title: string;
  text: string;
  priceLabel: string;
  button: string;
  categorySlugs: string[];
  excludeCategorySlugs: string[];
};

export type AppointmentConfig = {
  eyebrow: string;
  title: string;
  intro: string;
  previewNote: string;
  submit: string;
  confirmTitle: string;
  confirmText: string;
  daysAhead: number;
  weekdaySlots: string[];
  saturdaySlots: string[];
};

export type SeoPage = {
  title: string;
  description: string;
};

export type SeoConfig = {
  siteName: string;
  siteUrl: string;
  defaultTitle: string;
  defaultDescription: string;
  categoryTitle: string;
  categoryDescription: string;
  productTitle: string;
  productDescription: string;
  campaignTitle: string;
  searchTitle: string;
  pages: Record<string, SeoPage>;
};

export type StoreReview = {
  storeId: string;
  rating: number;
  reviewCount: number;
  mapsQuery: string;
};

/** Real Google quotes only. Leave text null until a genuine review is added. */
export type ReviewQuote = {
  storeId: string | null;
  author: string | null;
  text: string | null;
};

/** Verbatim 5-star Google review. The shop shows these only when the list is non-empty. */
export type ReviewHighlight = {
  text: string;
  author: string;
  store: string;
  rating: number;
  sourceUrl: string;
};

export type ReviewsConfig = {
  lookedUpOn: string;
  sourceLabel: string;
  combinedRating: number;
  combinedCount: number;
  summary: string;
  googleLinkLabel: string;
  mapsQuery: string;
  quotePlaceholder: string;
  /** Kept for a later update. The shop does not show per-store scores. */
  stores: StoreReview[];
  quotes: ReviewQuote[];
  /** Real Google review quotes. Empty means the homepage renders no quote strip. */
  highlights: ReviewHighlight[];
};

export type CartLine = {
  productId: string;
  slug: string;
  quantity: number;
};

/** A bundle the customer added. The discount applies only while the cart still holds each item. */
export type CartBundle = {
  bundleId: string;
  quantity: number;
};
