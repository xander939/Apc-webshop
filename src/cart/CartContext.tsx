import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { BundleConfig, CartBundle, CartLine, Product } from "../data/types";

type CartContextValue = {
  lines: CartLine[];
  bundles: CartBundle[];
  count: number;
  add: (product: Product, quantity?: number) => void;
  addBundle: (bundle: BundleConfig, products: Product[]) => void;
  setQuantity: (productId: string, quantity: number) => void;
  remove: (productId: string) => void;
  clear: () => void;
  /** Increments after a product or bundle is added. The cart upsell notice listens to this. */
  addedSeq: number;
};

type CartState = {
  lines: CartLine[];
  bundles: CartBundle[];
};

const CartContext = createContext<CartContextValue | null>(null);
const STORAGE_KEY = "apc-cart-v1";

function readStored(): CartState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { lines: [], bundles: [] };
    const parsed = JSON.parse(raw) as CartLine[] | CartState;
    if (Array.isArray(parsed)) return { lines: parsed, bundles: [] };
    return {
      lines: Array.isArray(parsed.lines) ? parsed.lines : [],
      bundles: Array.isArray(parsed.bundles) ? parsed.bundles : [],
    };
  } catch {
    return { lines: [], bundles: [] };
  }
}

function addProduct(lines: CartLine[], product: Product, quantity: number): CartLine[] {
  const existing = lines.find((line) => line.productId === product.id);
  if (existing) {
    return lines.map((line) =>
      line.productId === product.id ? { ...line, quantity: line.quantity + quantity } : line,
    );
  }
  return [...lines, { productId: product.id, slug: product.slug, quantity }];
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<CartState>(() => readStored());
  const [addedSeq, setAddedSeq] = useState(0);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
  }, [cart]);

  const value = useMemo<CartContextValue>(() => {
    const count = cart.lines.reduce((sum, line) => sum + line.quantity, 0);
    return {
      lines: cart.lines,
      bundles: cart.bundles,
      count,
      addedSeq,
      add(product, quantity = 1) {
        setCart((current) => ({ ...current, lines: addProduct(current.lines, product, quantity) }));
        setAddedSeq((current) => current + 1);
      },
      addBundle(bundle, products) {
        setCart((current) => {
          const lines = products.reduce((next, product) => addProduct(next, product, 1), current.lines);
          const existing = current.bundles.find((item) => item.bundleId === bundle.id);
          const bundles = existing
            ? current.bundles.map((item) =>
                item.bundleId === bundle.id ? { ...item, quantity: item.quantity + 1 } : item,
              )
            : [...current.bundles, { bundleId: bundle.id, quantity: 1 }];
          return { lines, bundles };
        });
        setAddedSeq((current) => current + 1);
      },
      setQuantity(productId, quantity) {
        setCart((current) => ({
          ...current,
          lines:
            quantity <= 0
              ? current.lines.filter((line) => line.productId !== productId)
              : current.lines.map((line) => (line.productId === productId ? { ...line, quantity } : line)),
        }));
      },
      remove(productId) {
        setCart((current) => ({
          ...current,
          lines: current.lines.filter((line) => line.productId !== productId),
        }));
      },
      clear() {
        setCart({ lines: [], bundles: [] });
      },
    };
  }, [cart, addedSeq]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const value = useContext(CartContext);
  if (!value) throw new Error("useCart must be used within CartProvider");
  return value;
}
