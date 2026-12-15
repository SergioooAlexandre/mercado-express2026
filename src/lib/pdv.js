import { getAdminToken } from "@/lib/admin-db";

export const PAYMENT_METHODS = [
  { value: "dinheiro", label: "Dinheiro", short: "Dinheiro" },
  { value: "pix", label: "Pix", short: "Pix" },
  { value: "debito", label: "Cartão de débito", short: "Débito" },
  { value: "credito", label: "Cartão de crédito", short: "Crédito" },
];

export const PAYMENT_LABEL = Object.fromEntries(
  PAYMENT_METHODS.map((method) => [method.value, method.label]),
);

export const paymentSummary = (payments = []) =>
  payments
    .map((payment) => `${PAYMENT_LABEL[payment.method] || payment.method} ${(Number(payment.amount_cents || 0) / 100).toFixed(2)}`)
    .join(" + ");

export const newRequestId = () => {
  if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
  return `req-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
};

export const saleTotal = (items = []) =>
  items.reduce(
    (sum, item) => sum + Math.max(0, Math.round(item.unit_price_cents * item.quantity) - (item.discount_cents || 0)),
    0,
  );

export const lineTotal = (item) =>
  Math.max(0, Math.round(item.unit_price_cents * item.quantity) - (item.discount_cents || 0));

async function post(url, payload) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", "x-admin-token": getAdminToken() },
    body: JSON.stringify(payload),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Não foi possível concluir a operação.");
  return data;
}

export const createPosSale = (payload) => post("/api/pdv/sales", payload);
export const cancelPosSale = (payload) => post("/api/pdv/cancel-sale", payload);