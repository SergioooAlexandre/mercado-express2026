export const brl = (cents = 0) =>
  (Number(cents || 0) / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });

export const UNIT_LABEL = {
  kg: "kg",
  g: "g",
  l: "L",
  ml: "ml",
  un: "un",
  pacote: "pacote",
};

export const UNIT_OPTIONS = [
  { value: "un", label: "Unidade" },
  { value: "kg", label: "Quilo (kg)" },
  { value: "g", label: "Grama (g)" },
  { value: "l", label: "Litro (L)" },
  { value: "ml", label: "Mililitro (ml)" },
  { value: "pacote", label: "Pacote" },
];

export const isFractional = (unit) => unit === "kg" || unit === "l" || unit === "g" || unit === "ml";

export const formatQty = (qty, unit) => {
  const value = Number(qty || 0);
  const formatted = value.toLocaleString("pt-BR", { maximumFractionDigits: 3 });
  if (unit === "un") return `${formatted} ${value === 1 ? "unidade" : "unidades"}`;
  if (unit === "pacote") return `${formatted} ${value === 1 ? "pacote" : "pacotes"}`;
  return `${formatted} ${UNIT_LABEL[unit] || ""}`.trim();
};

export const priceOf = (product) =>
  product?.promo_price_cents ?? product?.price_cents ?? 0;

export const discountPercent = (product) => {
  if (!product?.promo_price_cents || !product?.price_cents) return 0;
  return Math.round((1 - product.promo_price_cents / product.price_cents) * 100);
};

export const stepOf = (product) => product?.step || (isFractional(product?.unit) ? 0.5 : 1);

export const lineTotal = (unitPriceCents, qty) => Math.round(unitPriceCents * qty);

export const formatDate = (iso) =>
  new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  });

export const onlyDigits = (value = "") => String(value).replace(/\D/g, "");