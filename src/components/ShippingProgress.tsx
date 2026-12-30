import { formatPrice } from "../data/repository";
import type { SiteContent } from "../data/types";

export function ShippingProgress({ site, totalCents }: { site: SiteContent; totalCents: number }) {
  const threshold = site.commerce.freeShippingFromCents;
  const remaining = Math.max(0, threshold - totalCents);
  const progress = threshold > 0 ? Math.min(100, Math.round((totalCents / threshold) * 100)) : 0;
  const under = remaining > 0;

  return (
    <div className="ship-hint">
      <p>
        {under
          ? `Nog ${formatPrice(remaining)} tot de previewdrempel van ${formatPrice(threshold)}.`
          : `Uw mandje is boven de previewdrempel van ${formatPrice(threshold)}.`}
      </p>
      <div className="ship-bar" aria-hidden="true">
        <span style={{ width: `${progress}%` }} />
      </div>
      {under ? <p className="pickup-alt">{site.commerce.pickupLabel}</p> : null}
      <p className="placeholder-note">{site.commerce.freeShippingNote}</p>
    </div>
  );
}
