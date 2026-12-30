import { usePickup } from "../pickup/PickupContext";
import type { Product, SiteContent } from "../data/types";
import { pickupPromise, storeAddress, storeById, storeStock } from "../services/pickup";

export function PickupChoice({
  site,
  product,
  products,
}: {
  site: SiteContent;
  product?: Product;
  products?: Product[];
}) {
  const pickup = usePickup();
  const selected = storeById(site, pickup.storeId) ?? null;
  const stockProducts = products ?? (product ? [product] : []);

  return (
    <fieldset className="pickup-choice">
      <legend>{site.pickup.storeLegend}</legend>
      <div className="store-pick">
        {site.stores.map((store) => {
          const checked = selected?.id === store.id;
          const stock = stockProducts[0] ? storeStock(stockProducts[0], store.id, site) : null;
          return (
            <label key={store.id} className={checked ? "store-option selected" : "store-option"}>
              <input
                type="radio"
                name="pickup-store"
                value={store.id}
                checked={checked}
                onChange={() => pickup.setStoreId(store.id)}
              />
              <span>
                <strong>{storeAddress(store)}</strong>
                <small>
                  {store.postalCode} {store.city}
                </small>
                {stock ? <small>{stock.label}</small> : null}
              </span>
            </label>
          );
        })}
      </div>
      {selected && stockProducts.length > 0 ? (
        <p className="pickup-ready">
          {stockProducts.every((item) => storeStock(item, selected.id, site).status === "in_stock")
            ? pickupPromise(stockProducts[0], selected.id, site)
            : site.pickup.orderNote}
        </p>
      ) : (
        <p className="muted">{site.pickup.chooseStoreHint}</p>
      )}
    </fieldset>
  );
}

export function ChosenStoreNote({ site }: { site: SiteContent }) {
  const pickup = usePickup();
  const store = storeById(site, pickup.storeId);
  if (!store) return null;
  return (
    <p className="chosen-store">
      {site.pickup.headerPrefix} {store.name}
      <span>
        {store.street}, {store.postalCode} {store.city}
      </span>
    </p>
  );
}
