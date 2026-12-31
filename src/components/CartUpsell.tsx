import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useCart } from "../cart/CartContext";
import { formatPrice, productCardImage } from "../data/repository";
import type { Catalog, Product, SiteContent } from "../data/types";
import { usePickup } from "../pickup/PickupContext";
import { trackEvent } from "../services/analytics";
import { cartCompanionSuggestions, suggestionSale } from "../services/merchandising";

type CartUpsellValue = {
  /** Returns true when the popup opened and the caller should not continue yet. */
  requestCart: () => boolean;
};

const CartUpsellContext = createContext<CartUpsellValue | null>(null);

function seenKey(site: SiteContent): string {
  return site.merchandising.cartUpsell.storageKey;
}

function alreadySeen(site: SiteContent): boolean {
  try {
    return sessionStorage.getItem(seenKey(site)) === "seen";
  } catch {
    return false;
  }
}

function markSeen(site: SiteContent) {
  try {
    sessionStorage.setItem(seenKey(site), "seen");
  } catch {
    /* Session storage can be blocked. The popup may show again in that case. */
  }
}

export function CartUpsellProvider({
  catalog,
  site,
  children,
}: {
  catalog: Catalog;
  site: SiteContent;
  children: ReactNode;
}) {
  const cart = useCart();
  const pickup = usePickup();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState(false);
  const suppressNotice = useRef(false);
  const copy = site.merchandising.cartUpsell;
  const requestRef = useRef<() => boolean>(() => false);

  const suggestions = useMemo(
    () => cartCompanionSuggestions(catalog, site, cart.lines, pickup.storeId),
    [catalog, site, cart.lines, pickup.storeId],
  );

  useEffect(() => {
    if (cart.addedSeq === 0) return;
    if (suppressNotice.current) {
      suppressNotice.current = false;
      return;
    }
    if (location.pathname === "/winkelmandje") return;
    setNotice(true);
  }, [cart.addedSeq, location.pathname]);

  function requestCart(): boolean {
    if (!copy.enabled || cart.lines.length === 0 || suggestions.length === 0 || alreadySeen(site)) return false;
    markSeen(site);
    setNotice(false);
    setOpen(true);
    trackEvent(site, "cart_upsell_shown", {
      suggestionSlugs: suggestions.map((product) => product.slug),
      cartCount: cart.count,
    });
    return true;
  }

  function closePopup() {
    setOpen(false);
    trackEvent(site, "cart_upsell_close", { cartCount: cart.count });
  }

  function continueToCart() {
    setOpen(false);
    trackEvent(site, "cart_upsell_continue", { cartCount: cart.count });
    navigate("/winkelmandje");
  }

  function addSuggestion(product: Product) {
    suppressNotice.current = true;
    cart.add(product);
    trackEvent(site, "cart_upsell_add", { slug: product.slug });
  }

  requestRef.current = requestCart;
  const value = useMemo<CartUpsellValue>(() => ({ requestCart: () => requestRef.current() }), []);

  return (
    <CartUpsellContext.Provider value={value}>
      {children}
      {notice && !open ? (
        <div className="cart-added-note" role="status">
          <p>{copy.afterAddText}</p>
          <button
            className="btn btn-primary"
            type="button"
            onClick={() => {
              setNotice(false);
              if (!requestCart()) navigate("/winkelmandje");
            }}
          >
            {copy.afterAddLabel}
          </button>
        </div>
      ) : null}
      {open ? (
        <CartUpsellDialog
          catalog={catalog}
          site={site}
          suggestions={suggestions}
          cartSlugs={new Set(cart.lines.map((line) => line.slug))}
          onAdd={addSuggestion}
          onClose={closePopup}
          onContinue={continueToCart}
        />
      ) : null}
    </CartUpsellContext.Provider>
  );
}

export function useCartUpsell() {
  const value = useContext(CartUpsellContext);
  if (!value) throw new Error("useCartUpsell must be used within CartUpsellProvider");
  return value;
}

function CartUpsellDialog({
  catalog,
  site,
  suggestions,
  cartSlugs,
  onAdd,
  onClose,
  onContinue,
}: {
  catalog: Catalog;
  site: SiteContent;
  suggestions: Product[];
  cartSlugs: Set<string>;
  onAdd: (product: Product) => void;
  onClose: () => void;
  onContinue: () => void;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  const copy = site.merchandising.cartUpsell;
  closeRef.current = onClose;

  useEffect(() => {
    const previously = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = dialogRef.current;
    const focusable = () =>
      dialog
        ? [...dialog.querySelectorAll<HTMLElement>("button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])")].filter(
            (element) => !element.hasAttribute("disabled"),
          )
        : [];
    focusable()[0]?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      const items = focusable();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
      previously?.focus();
    };
  }, []);

  return (
    <div className="cart-upsell-backdrop" onClick={onClose}>
      <div
        ref={dialogRef}
        className="cart-upsell"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-upsell-title"
        onClick={(event) => event.stopPropagation()}
      >
        <button className="cart-upsell-close" type="button" onClick={onClose} aria-label={copy.closeLabel}>
          ×
        </button>
        <h2 id="cart-upsell-title">{copy.title}</h2>
        {suggestions.length > 0 ? (
          <ul className="cart-upsell-list">
            {suggestions.map((product) => {
              const offer = suggestionSale(catalog, site, product, cartSlugs);
              const image = productCardImage(product);
              return (
                <li key={product.id}>
                  {image ? <img src={image} alt="" /> : <span className="placeholder">Foto volgt</span>}
                  <div>
                    <strong>{product.name}</strong>
                    <p className="price">
                      {offer.discountPercent ? <s className="price-was">{formatPrice(offer.listCents)}</s> : null}
                      {formatPrice(offer.saleCents)}{" "}
                      {offer.discountPercent ? <span className="discount-badge">-{offer.discountPercent}%</span> : null}
                    </p>
                  </div>
                  <button className="btn btn-primary btn-small" type="button" onClick={() => onAdd(product)}>
                    {copy.addLabel}
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="muted">Deze suggesties zitten al in uw winkelmand.</p>
        )}
        <button className="btn btn-primary cart-upsell-continue" type="button" onClick={onContinue}>
          {copy.continueLabel}
        </button>
      </div>
    </div>
  );
}
