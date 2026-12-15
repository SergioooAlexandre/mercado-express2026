import { useEffect, useMemo, useState } from "react";
import { base44 } from "@/api/base44Client";
import { CATALOG_PRODUCTS } from "@/lib/catalog-data";
import { CATEGORY_SEED } from "@/lib/categories";
import { DEFAULT_SETTINGS } from "@/lib/store-defaults";

const normalize = (value = "") =>
  String(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

let productsCache = null;
let productsPromise = null;
let categoriesCache = null;
let settingsCache = null;

async function fetchAllProducts() {
  if (productsCache) return productsCache;
  if (!productsPromise) {
    productsPromise = (async () => {
      let items = [];
      let cursor;
      for (let page = 0; page < 6; page += 1) {
        const result = await base44.entities.Product.list({ limit: 100, cursor });
        const batch = Array.isArray(result) ? result : result.items || [];
        items = items.concat(batch);
        if (Array.isArray(result) || !result.has_more) break;
        cursor = result.next_cursor;
      }
      productsCache = items.length ? items : CATALOG_PRODUCTS;
      return productsCache;
    })().catch(() => {
      productsCache = CATALOG_PRODUCTS;
      return productsCache;
    });
  }
  return productsPromise;
}

async function fetchCategories() {
  if (categoriesCache) return categoriesCache;
  try {
    const result = await base44.entities.Category.list({ limit: 50 });
    const items = Array.isArray(result) ? result : result.items || [];
    categoriesCache = items.length
      ? items.filter((item) => item.active !== false).sort((a, b) => (a.order || 0) - (b.order || 0))
      : CATEGORY_SEED;
  } catch {
    categoriesCache = CATEGORY_SEED;
  }
  return categoriesCache;
}

async function fetchSettings() {
  if (settingsCache) return settingsCache;
  try {
    const result = await base44.entities.StoreSettings.list({ limit: 1 });
    const items = Array.isArray(result) ? result : result.items || [];
    settingsCache = items[0] ? { ...DEFAULT_SETTINGS, ...items[0] } : DEFAULT_SETTINGS;
  } catch {
    settingsCache = DEFAULT_SETTINGS;
  }
  return settingsCache;
}

export function filterProducts(products, { q, categoria, ordenar, filtro } = {}) {
  let list = products.filter((product) => product.active !== false);

  if (categoria) list = list.filter((product) => product.category === categoria);
  if (filtro === "promocoes") list = list.filter((product) => product.is_promo);
  if (filtro === "mais-vendidos") list = list.filter((product) => product.best_seller);
  if (filtro === "disponiveis") list = list.filter((product) => product.stock > 0);

  if (q) {
    const term = normalize(q);
    list = list.filter((product) => {
      const categoryName =
        CATEGORY_SEED.find((category) => category.slug === product.category)?.name || "";
      return (
        normalize(product.name).includes(term) ||
        normalize(product.subcategory).includes(term) ||
        normalize(categoryName).includes(term)
      );
    });
  }

  const price = (product) => product.promo_price_cents ?? product.price_cents;
  const sorted = [...list];
  if (ordenar === "menor-preco") sorted.sort((a, b) => price(a) - price(b));
  else if (ordenar === "maior-preco") sorted.sort((a, b) => price(b) - price(a));
  else if (ordenar === "populares")
    sorted.sort((a, b) => Number(b.best_seller) - Number(a.best_seller));
  else if (ordenar === "promocoes")
    sorted.sort((a, b) => Number(b.is_promo) - Number(a.is_promo));
  return sorted;
}

export function useProducts(params = {}) {
  const [products, setProducts] = useState(productsCache || []);

  useEffect(() => {
    let active = true;
    fetchAllProducts().then((list) => {
      if (active) setProducts(list);
    });
    return () => {
      active = false;
    };
  }, []);

  const { q, categoria, ordenar, filtro } = params;
  return useMemo(
    () => filterProducts(products, { q, categoria, ordenar, filtro }),
    [products, q, categoria, ordenar, filtro],
  );
}

export function useProduct(slug) {
  const [state, setState] = useState({ product: null, loading: true });

  useEffect(() => {
    let active = true;
    setState({ product: null, loading: true });
    base44.entities.Product.filter({ slug }, { limit: 1 })
      .then((result) => {
        const items = Array.isArray(result) ? result : result.items || [];
        if (active) setState({ product: items[0] || null, loading: false });
      })
      .catch(() => {
        if (active) setState({ product: null, loading: false });
      });
    return () => {
      active = false;
    };
  }, [slug]);

  return state;
}

export function useCategories() {
  const [categories, setCategories] = useState(categoriesCache || CATEGORY_SEED);
  useEffect(() => {
    let active = true;
    fetchCategories().then((list) => {
      if (active) setCategories(list);
    });
    return () => {
      active = false;
    };
  }, []);
  return categories;
}

export function useSettings() {
  const [settings, setSettings] = useState(settingsCache || DEFAULT_SETTINGS);
  useEffect(() => {
    let active = true;
    fetchSettings().then((value) => {
      if (active) setSettings(value);
    });
    return () => {
      active = false;
    };
  }, []);
  return settings;
}