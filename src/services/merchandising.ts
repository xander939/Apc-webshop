import type { CartBundle, Catalog, Product, SiteContent } from "../data/types";
import { getProduct } from "../data/repository";
import {
  bundleDiscountPercent,
  bundleProducts,
  priceAfterPercent,
  productDiscountPercent,
  salePriceCents,
  winningDiscountPercent,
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
