import { Link } from "react-router-dom";
import { useCart } from "../cart/CartContext";
import { formatPrice, productCardImage } from "../data/repository";
import type { Catalog, SiteContent } from "../data/types";
import { cartBundleDiscountCents, cartLineTotalCents, cartTotalCents } from "../services/merchandising";
import { bundleDiscountPercent, productSale } from "../services/promotions";
import { useCartUpsell } from "./CartUpsell";
import { ChosenStoreNote } from "./PickupChoice";
import { ShippingProgress } from "./ShippingProgress";

export function MiniCart({
  catalog,
  site,
  open,
  onClose,
}: {
  catalog: Catalog;
  site: SiteContent;
  open: boolean;
  onClose: () => void;
}) {
  const cart = useCart();
  const upsell = useCartUpsell();
  if (!open) return null;
  const lines = cart.lines
    .map((line) => ({ line, product: catalog.products.find((product) => product.id === line.productId) }))
    .filter((item) => item.product);
  const lineTotal = cartLineTotalCents(catalog, cart.lines, site);
  const bundleDiscount = cartBundleDiscountCents(catalog, site, cart.lines, cart.bundles);
  const total = cartTotalCents(catalog, cart.lines, site, cart.bundles);

  return (
    <div className="minicart-backdrop" onClick={onClose}>
      <aside className="minicart" role="dialog" aria-label="Miniwinkelmand" onClick={(event) => event.stopPropagation()}>
        <div className="minicart-head">
          <h2>Winkelmand</h2>
          <button className="text-btn" type="button" onClick={onClose}>
            Sluiten
          </button>
        </div>
        {lines.length === 0 ? (
          <p className="empty">Uw winkelmand is leeg.</p>
        ) : (
          <>
            <ul className="minicart-lines">
              {lines.map(({ line, product }) => (
                <li key={product!.id}>
                  {productCardImage(product!) ? <img src={productCardImage(product!)!} alt={product!.name} /> : null}
                  <div>
                    <Link to={`/shop/${product!.slug}`} onClick={onClose}>
                      {product!.name}
                    </Link>
                    <p>
                      {line.quantity} × {formatPrice(productSale(catalog, site, product!).saleCents)}
                      {productSale(catalog, site, product!).discountPercent
                        ? ` (-${productSale(catalog, site, product!).discountPercent}%)`
                        : ""}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
            <ChosenStoreNote site={site} />
            <ShippingProgress site={site} totalCents={total} />
            {bundleDiscount > 0 ? (
              <>
                <p>
                  Subtotaal <strong>{formatPrice(lineTotal)}</strong>
                </p>
                <p>
                  Bundelkorting -{bundleDiscountPercent(site)}% <strong>-{formatPrice(bundleDiscount)}</strong>
                </p>
              </>
            ) : null}
            <p>
              Totaal <strong>{formatPrice(total)}</strong>
            </p>
          </>
        )}
        <Link
          className="btn btn-primary"
          to="/winkelmandje"
          onClick={(event) => {
            onClose();
            if (upsell.requestCart()) event.preventDefault();
          }}
        >
          Naar de winkelmand
        </Link>
      </aside>
    </div>
  );
}
