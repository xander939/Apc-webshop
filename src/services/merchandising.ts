import type { CartBundle, Catalog, Product, SiteContent } from "../data/types";
import { getProduct } from "../data/repository";
import { storeStock } from "./pickup";
import {
  bundleDiscountPercent,
  bundleProducts,
  priceAfterPercent,
  productDiscountPercent,
  productSale,
  salePriceCents,
  winningDiscountPercent,
  type ProductSale,
} from "./promotions";

/** Rule-based companions from site.merchandising. Later an admin can edit the same rules. */
export function frequentlyBoughtTogether(catalog: Catalog, site: SiteContent, product: Product): Product[] {
  const rules = site.merchandising.frequentlyBoughtTogether.filter((rule) =>
    rule.matchCategorySlugs.some((slug) => product.categorySlugs.includes(slug)),
  );
  const seen = new Set<string>([product.slug]);
  const companions: Product[] = [];
  for (const rule of rules) {
    for (const slug of rule.companionSlugs) {
      const companion = getProduct(catalog, slug);
      if (!companion || seen.has(companion.slug)) continue;
      seen.add(companion.slug);
      companions.push(companion);
    }
  }
  return companions.slice(0, 4);
}

function stockRank(product: Product, storeId: string | null, site: SiteContent): number {
  if (storeId) {
    const status = storeStock(product, storeId, site).status;
    if (status === "in_stock") return 0;
    if (status === "unknown") return 1;
    return 2;
  }
  const recorded = product.stockByStore ? Object.values(product.stockByStore) : [];
  if (recorded.length === 0 || recorded.some((item) => item.status === "in_stock")) return 0;
  if (recorded.some((item) => item.status === "unknown")) return 1;
  return 2;
}

function pushCompanion(catalog: Catalog, slug: string, seen: Set<string>, companions: Product[]) {
  const companion = getProduct(catalog, slug);
  if (!companion || seen.has(companion.slug)) return;
  seen.add(companion.slug);
  companions.push(companion);
}

/**
 * Suggestions for the cart click-through popup.
 * Today this reuses the “Vaak samen gekocht” rules. Set `cartUpsell.source` to `orders`
 * and fill `cartUpsell.orderPairs` when real order data replaces the rules.
 */
export function cartCompanionSuggestions(
  catalog: Catalog,
  site: SiteContent,
  cartLines: { productId: string; slug: string }[],
  storeId: string | null,
): Product[] {
  const config = site.merchandising.cartUpsell;
  if (!config?.enabled || cartLines.length === 0) return [];
  const cartProducts = cartLines
    .map((line) => catalog.products.find((product) => product.id === line.productId))
    .filter((product): product is Product => Boolean(product));
  const seen = new Set(cartProducts.map((product) => product.slug));
  const companions: Product[] = [];
  const useOrders = config.source === "orders" && config.orderPairs.length > 0;
  if (useOrders) {
    for (const product of cartProducts) {
      const pair = config.orderPairs.find((item) => item.productSlug === product.slug);
      for (const slug of pair?.companionSlugs ?? []) pushCompanion(catalog, slug, seen, companions);
    }
  } else {
    for (const product of cartProducts) {
      for (const companion of frequentlyBoughtTogether(catalog, site, product)) {
        pushCompanion(catalog, companion.slug, seen, companions);
      }
    }
  }
  const limit = Math.max(1, Math.min(4, config.maxSuggestions || 4));
  return companions
    .map((product, index) => ({ product, index, rank: stockRank(product, storeId, site) }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .slice(0, limit)
    .map((item) => item.product);
}

/** Price for a suggestion. A bundle percent applies only when adding this item completes that bundle. */
export function suggestionSale(
  catalog: Catalog,
  site: SiteContent,
  product: Product,
  cartSlugs: Set<string>,
): ProductSale & { bundleApplied: boolean } {
  const campaign = productSale(catalog, site, product);
  const bundlePercent = bundleDiscountPercent(site);
  const completesBundle = site.bundles.some((bundle) => {
    if (!bundle.productSlugs.includes(product.slug) || bundle.productSlugs.length < 2) return false;
    return bundle.productSlugs.every((slug) => slug === product.slug || cartSlugs.has(slug));
  });
  const winning = winningDiscountPercent(campaign.discountPercent, completesBundle ? bundlePercent : null);
  if (product.priceCents == null || winning == null) {
    return { ...campaign, bundleApplied: false };
  }
  return {
    listCents: product.priceCents,
    saleCents: priceAfterPercent(product.priceCents, winning),
    discountPercent: winning,
    bundleApplied: Boolean(completesBundle && bundlePercent != null && winning === bundlePercent && (campaign.discountPercent ?? 0) < bundlePercent),
  };
}

export function cartAddOns(catalog: Catalog, site: SiteContent, cartProductIds: string[]): Product[] {
  const inCart = new Set(cartProductIds);
  return site.merchandising.cartAddOnSlugs
    .map((slug) => getProduct(catalog, slug))
    .filter((product): product is Product => Boolean(product))
    .filter((product) => !inCart.has(product.id))
    .filter((product) => product.priceCents != null && product.priceCents < site.commerce.cartAddOnMaxCents)
    .slice(0, 4);
}

export function cartLineTotalCents(
  catalog: Catalog,
  lines: { productId: string; quantity: number }[],
  site: SiteContent,
): number {
  return lines.reduce((sum, line) => {
    const product = catalog.products.find((item) => item.id === line.productId);
    if (!product) return sum;
    return sum + salePriceCents(catalog, site, product) * line.quantity;
  }, 0);
}

/**
 * Extra reduction from added bundles. A unit already on a higher campaign discount
 * keeps that campaign price, so the two discounts are not stacked.
 */
export function cartBundleDiscountCents(
  catalog: Catalog,
  site: SiteContent,
  lines: { productId: string; quantity: number }[],
  bundles: CartBundle[],
): number {
  const bundlePercent = bundleDiscountPercent(site);
  if (bundlePercent == null) return 0;
  const remaining = new Map(lines.map((line) => [line.productId, line.quantity]));
  let discount = 0;
  for (const entry of bundles) {
    const bundle = site.bundles.find((item) => item.id === entry.bundleId);
    if (!bundle) continue;
    const products = bundleProducts(catalog, bundle);
    if (products.length !== bundle.productSlugs.length || products.some((product) => product.priceCents == null)) continue;
    for (let index = 0; index < entry.quantity; index += 1) {
      if (products.some((product) => (remaining.get(product.id) ?? 0) < 1)) break;
      for (const product of products) {
        remaining.set(product.id, (remaining.get(product.id) ?? 0) - 1);
        const listCents = product.priceCents ?? 0;
        const campaignPercent = productDiscountPercent(catalog, site, product);
        const before = priceAfterPercent(listCents, campaignPercent);
        const after = priceAfterPercent(listCents, winningDiscountPercent(campaignPercent, bundlePercent));
        discount += before - after;
      }
    }
  }
  return discount;
}

export function cartTotalCents(
  catalog: Catalog,
  lines: { productId: string; quantity: number }[],
  site: SiteContent,
  bundles: CartBundle[] = [],
): number {
  return Math.max(0, cartLineTotalCents(catalog, lines, site) - cartBundleDiscountCents(catalog, site, lines, bundles));
}
