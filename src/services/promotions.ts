import type { BundleConfig, Campaign, Catalog, MonthlyCampaign, Product, SiteContent } from "../data/types";
import { formatPrice, getCategory, getProduct, productsForCategory, searchProducts } from "../data/repository";

/**
 * Promotions are read from site.json today.
 * TODO: when integrations.promotions.source is "api", load campaigns, the monthly deal,
 * the monthly campaign band, and bundles from the future admin/API and keep these helpers
 * as the only read path.
 */

export function activeMonthlyCampaign(site: SiteContent, now = new Date()): MonthlyCampaign | null {
  // TODO: when site.integrations.promotions.source is "api", select the monthly campaign from /api/promotions.
  const config = site.monthlyCampaigns;
  if (!config?.items?.length) return null;
  const override = config.overrideMonth;
  const month = override != null && override >= 1 && override <= 12 ? override : now.getMonth() + 1;
  return config.items.find((campaign) => campaign.enabled && campaign.months.includes(month)) ?? null;
}

export function monthlyCampaignSearchTerms(campaign: MonthlyCampaign): string[] {
  const terms = [...(campaign.searchTerms ?? []), campaign.searchQuery ?? ""];
  return [...new Set(terms.map((term) => term.trim()).filter(Boolean))];
}

export function monthlyCampaignHref(catalog: Catalog, campaign: MonthlyCampaign): string {
  if (campaign.categorySlug && getCategory(catalog, campaign.categorySlug)) {
    return `/shop/${campaign.categorySlug}`;
  }
  if (monthlyCampaignSearchTerms(campaign).length > 0) return "/shop?actie=maand";
  return "/shop";
}

/** Products for the shop filter, using the campaign category or its search terms. */
export function monthlyCampaignProducts(catalog: Catalog, campaign: MonthlyCampaign): Product[] {
  if (campaign.categorySlug && getCategory(catalog, campaign.categorySlug)) {
    return productsForCategory(catalog, campaign.categorySlug);
  }
  const seen = new Set<string>();
  const products: Product[] = [];
  for (const term of monthlyCampaignSearchTerms(campaign)) {
    for (const product of searchProducts(catalog, term)) {
      if (seen.has(product.slug)) continue;
      seen.add(product.slug);
      products.push(product);
    }
  }
  return products;
}

export function activeCampaign(site: SiteContent, now = new Date()): Campaign | null {
  // TODO: when site.integrations.promotions.source is "api", select the campaign from /api/promotions.
  const forced = site.campaigns.forcedId
    ? site.campaigns.items.find((campaign) => campaign.id === site.campaigns.forcedId)
    : undefined;
  if (forced) return forced;
  const today = now.toISOString().slice(0, 10);
  return (
    site.campaigns.items.find(
      (campaign) => campaign.enabled && campaign.startsOn <= today && today <= campaign.endsOn,
    ) ?? null
  );
}

export function campaignBySlug(site: SiteContent, slug: string): Campaign | undefined {
  return site.campaigns.items.find((campaign) => campaign.slug === slug);
}

export function productsForSlugs(catalog: Catalog, slugs: string[]): Product[] {
  return slugs
    .map((slug) => getProduct(catalog, slug))
    .filter((product): product is Product => Boolean(product));
}

export function campaignProducts(catalog: Catalog, campaign: Campaign): Product[] {
  const seen = new Set<string>();
  const products: Product[] = [];
  for (const slug of campaign.productSlugs) {
    const product = getProduct(catalog, slug);
    if (product && !seen.has(product.slug)) {
      seen.add(product.slug);
      products.push(product);
    }
  }
  for (const categorySlug of campaign.categorySlugs) {
    const category = getCategory(catalog, categorySlug);
    if (!category) continue;
    for (const slug of category.productSlugs) {
      const product = getProduct(catalog, slug);
      if (product && !seen.has(product.slug)) {
        seen.add(product.slug);
        products.push(product);
      }
    }
  }
  return products;
}

export function bundleProducts(catalog: Catalog, bundle: BundleConfig): Product[] {
  return productsForSlugs(catalog, bundle.productSlugs);
}

let campaignIdCache: { catalog: Catalog; campaignId: string; ids: Set<string> } | null = null;

function campaignProductIds(catalog: Catalog, campaign: MonthlyCampaign): Set<string> {
  if (campaignIdCache && campaignIdCache.catalog === catalog && campaignIdCache.campaignId === campaign.id) {
    return campaignIdCache.ids;
  }
  const ids = new Set(monthlyCampaignProducts(catalog, campaign).map((product) => product.id));
  campaignIdCache = { catalog, campaignId: campaign.id, ids };
  return ids;
}

/** Percentage off for this product in the active monthly campaign, or null. */
export function productDiscountPercent(catalog: Catalog, site: SiteContent, product: Product): number | null {
  const campaign = activeMonthlyCampaign(site);
  const percent = campaign?.discountPercent;
  if (!campaign || percent == null || percent <= 0 || percent >= 100) return null;
  return campaignProductIds(catalog, campaign).has(product.id) ? percent : null;
}

export type ProductSale = {
  listCents: number | null;
  saleCents: number | null;
  discountPercent: number | null;
};

/** List price and the price after the active monthly campaign discount, rounded to cents. */
export function productSale(catalog: Catalog, site: SiteContent, product: Product): ProductSale {
  const listCents = product.priceCents;
  const discountPercent = productDiscountPercent(catalog, site, product);
  if (listCents == null || discountPercent == null) {
    return { listCents, saleCents: listCents, discountPercent: null };
  }
  return {
    listCents,
    saleCents: Math.round((listCents * (100 - discountPercent)) / 100),
    discountPercent,
  };
}

export function salePriceCents(catalog: Catalog, site: SiteContent, product: Product): number {
  return productSale(catalog, site, product).saleCents ?? 0;
}

/** Home delivery cost for a subtotal after discounts. Pickup stays free. */
export function homeDeliveryCents(site: SiteContent, subtotalCents: number): number {
  if (subtotalCents >= site.commerce.freeShippingFromCents) return 0;
  return site.commerce.standardDeliveryCents;
}

/** Public free-delivery phrase, derived from the configurable threshold. */
export function freeShippingLabel(site: SiteContent): string {
  const cents = site.commerce.freeShippingFromCents;
  const amount = cents % 100 === 0 ? `€${cents / 100}` : formatPrice(cents);
  return `Gratis levering vanaf ${amount}`;
}

export function bundleTotalCents(products: Product[], bundle: BundleConfig): number | null {
  if (products.some((product) => product.priceCents == null)) return null;
  const sum = products.reduce((total, product) => total + (product.priceCents ?? 0), 0);
  if (bundle.discountCents == null) return sum;
  return Math.max(0, sum - bundle.discountCents);
}

export function bundleDiscountPercent(site: SiteContent): number | null {
  const percent = site.bundleDiscountPercent;
  if (percent == null || percent <= 0 || percent >= 100) return null;
  return percent;
}

export function priceAfterPercent(listCents: number, percent: number | null): number {
  if (percent == null || percent <= 0) return listCents;
  return Math.round((listCents * (100 - percent)) / 100);
}

/** Higher of the monthly campaign percent and the bundle percent. Discounts do not stack. */
export function winningDiscountPercent(campaignPercent: number | null, bundlePercent: number | null): number | null {
  const campaign = campaignPercent ?? 0;
  const bundle = bundlePercent ?? 0;
  const winning = Math.max(campaign, bundle);
  return winning > 0 ? winning : null;
}

export type BundleOffer = {
  beforeCents: number | null;
  afterCents: number | null;
  discountPercent: number | null;
};

/** Bundle card totals. `beforeCents` is the sum after campaign prices; `afterCents` applies the higher discount per item. */
export function bundleOffer(catalog: Catalog, site: SiteContent, bundle: BundleConfig): BundleOffer {
  const products = bundleProducts(catalog, bundle);
  const bundlePercent = bundleDiscountPercent(site);
  if (products.length !== bundle.productSlugs.length || products.some((product) => product.priceCents == null)) {
    return { beforeCents: null, afterCents: null, discountPercent: bundlePercent };
  }
  let beforeCents = 0;
  let afterCents = 0;
  for (const product of products) {
    const listCents = product.priceCents ?? 0;
    const campaignPercent = productDiscountPercent(catalog, site, product);
    beforeCents += priceAfterPercent(listCents, campaignPercent);
    afterCents += priceAfterPercent(listCents, winningDiscountPercent(campaignPercent, bundlePercent));
  }
  return { beforeCents, afterCents, discountPercent: bundlePercent };
}

