const jsonHeaders = { "content-type": "application/json" };

async function post(url, payload) {
  const response = await fetch(url, {
    method: "POST",
    headers: jsonHeaders,
    body: JSON.stringify(payload),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || "Não foi possível concluir a operação. Tente novamente.");
  }
  return data;
}

export const submitOrder = (payload) => post("/api/orders", payload);

// Meios de pagamento realmente habilitados no painel (nunca traz credenciais privadas).
export async function fetchCheckoutProviders() {
  const response = await fetch("/api/checkout/providers");
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Não foi possível carregar os meios de pagamento.");
  return data;
}

export const payOrderWithCard = (payload) => post("/api/checkout/mp/card", payload);

export const createPixCharge = (orderNumber) => post("/api/pix", { orderNumber });

export async function fetchOrder(orderNumber) {
  const response = await fetch(`/api/orders/${encodeURIComponent(orderNumber)}`);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Pedido não encontrado.");
  return data;
}