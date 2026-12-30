import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { CartLine, Product } from "../data/types";

type CartContextValue = {
  lines: CartLine[];
  count: number;
  add: (product: Product, quantity?: number) => void;
  setQuantity: (productId: string, quantity: number) => void;
  remove: (productId: string) => void;
  clear: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);
const STORAGE_KEY = "apc-cart-v1";

function readStored(): CartLine[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CartLine[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>(() => readStored());

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
  }, [lines]);

  const value = useMemo<CartContextValue>(() => {
    const count = lines.reduce((sum, line) => sum + line.quantity, 0);
    return {
      lines,
      count,
      add(product, quantity = 1) {
        setLines((current) => {
          const existing = current.find((line) => line.productId === product.id);
          if (existing) {
            return current.map((line) =>
              line.productId === product.id
                ? { ...line, quantity: line.quantity + quantity }
                : line,
            );
          }
          return [...current, { productId: product.id, slug: product.slug, quantity }];
        });
      },
      setQuantity(productId, quantity) {
        setLines((current) =>
          quantity <= 0
            ? current.filter((line) => line.productId !== productId)
            : current.map((line) => (line.productId === productId ? { ...line, quantity } : line)),
        );
      },
      remove(productId) {
        setLines((current) => current.filter((line) => line.productId !== productId));
      },
      clear() {
        setLines([]);
      },
    };
  }, [lines]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const value = useContext(CartContext);
  if (!value) throw new Error("useCart must be used within CartProvider");
  return value;
}
