import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { priceOf, stepOf } from "@/lib/format";

const CartContext = createContext(null);
const STORAGE_KEY = "mercado-express-cart-v1";

const clampQty = (value, product) => {
  const step = stepOf(product);
  const min = product.min_qty || step;
  const max = typeof product.stock === "number" ? product.stock : 999;
  let next = Math.round(Number(value) / step) * step;
  next = Math.max(min, Math.min(max, next));
  return Math.round(next * 1000) / 1000;
};

const toCartItem = (product, qty) => ({
  id: product.id,
  slug: product.slug,
  name: product.name,
  image_url: product.image_url || "",
  image_key: product.image_key || "",
  unit: product.unit || "un",
  step: stepOf(product),
  min_qty: product.min_qty || stepOf(product),
  stock: typeof product.stock === "number" ? product.stock : 999,
  price_cents: product.price_cents,
  promo_price_cents: product.promo_price_cents ?? null,
  qty,
});

export function CartProvider({ children }) {
  const [items, setItems] = useState([]);
  const [hydrated, setHydrated] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setItems(parsed);
      }
    } catch {
      /* storage unavailable */
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      /* storage unavailable */
    }
  }, [items, hydrated]);

  const add = useCallback((product, qty = 1, open = false) => {
    setItems((prev) => {
      const existing = prev.find((item) => item.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.id === product.id
            ? { ...item, qty: clampQty(item.qty + qty, { ...product, stock: item.stock }) }
            : item,
        );
      }
      return [...prev, toCartItem(product, clampQty(qty, product))];
    });
    if (open) setIsOpen(true);
  }, []);

  const setQty = useCallback((id, qty) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, qty: clampQty(qty, item) } : item)),
    );
  }, []);

  const remove = useCallback((id) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const clear = useCallback(() => setItems([]), []);

  const value = useMemo(() => {
    const count = items.reduce((sum, item) => sum + Math.ceil(item.qty), 0);
    const subtotal = items.reduce((sum, item) => sum + Math.round(priceOf(item) * item.qty), 0);
    const savings = items.reduce(
      (sum, item) =>
        item.promo_price_cents
          ? sum + Math.round((item.price_cents - item.promo_price_cents) * item.qty)
          : sum,
      0,
    );
    return {
      items,
      count,
      subtotal,
      savings,
      add,
      setQty,
      remove,
      clear,
      isOpen,
      openCart: () => setIsOpen(true),
      closeCart: () => setIsOpen(false),
      hydrated,
    };
  }, [items, add, setQty, remove, clear, isOpen, hydrated]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart precisa estar dentro de CartProvider");
  return context;
}