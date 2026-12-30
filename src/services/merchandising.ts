import type { Catalog, Product, SiteContent } from "../data/types";
import { getProduct } from "../data/repository";
import { salePriceCents } from "./promotions";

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

export function cartTotalCents(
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
