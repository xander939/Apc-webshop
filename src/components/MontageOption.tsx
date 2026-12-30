import { Link } from "react-router-dom";
import type { Product, SiteContent } from "../data/types";

export function MontageOption({ site, product }: { site: SiteContent; product?: Product }) {
  const href = product ? `/afspraak?product=${encodeURIComponent(product.slug)}` : "/afspraak";
  return (
    <aside className="montage-option">
      <h2>{site.montage.title}</h2>
      <p>
        {site.montage.text} <strong>{site.montage.priceLabel}</strong>
      </p>
      <Link className="btn btn-ghost" to={href}>
        {site.montage.button}
      </Link>
    </aside>
  );
}
