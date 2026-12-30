import { formatPrice } from "../data/repository";
import type { Catalog, Product, SiteContent } from "../data/types";
import { productSale } from "../services/promotions";

export function ProductPrice({
  catalog,
  site,
  product,
  large = false,
}: {
  catalog: Catalog;
  site: SiteContent;
  product: Product;
  large?: boolean;
}) {
  const offer = productSale(catalog, site, product);
  return (
    <p className={large ? "price price-lg" : "price"}>
      {offer.discountPercent ? <s className="price-was">{formatPrice(offer.listCents)}</s> : null}
      {formatPrice(offer.saleCents)}{" "}
      {offer.discountPercent ? <span className="discount-badge">-{offer.discountPercent}%</span> : null}
      <span>incl. btw</span>
    </p>
  );
}
