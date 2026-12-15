import { stripeGet } from "./stripe.server";
import { markOrderPaid } from "./orders.server";
import { syncMercadoPagoOrder } from "./mp-online/service.server";

// Confirma que o pagamento aprovado na Stripe corresponde exatamente ao pedido.
export function paymentMatchesOrder(intent, order) {
  if (!intent || intent.status !== "succeeded") return false;
  if (String(intent.currency || "").toLowerCase() !== "brl") return false;
  const paid = Number(intent.amount_received || intent.amount || 0);
  return paid === Number(order?.total_cents || 0);
}

// Escolhe o provedor do pedido: cada um confirma no seu próprio backend.
export async function syncOrderPayment(base44, order) {
  if (!order) return order;
  if (order.payment_provider === "mercadopago") return syncMercadoPagoOrder(base44, order);
  return syncPixPayment(base44, order);
}

// Rede de segurança do webhook: consulta a Stripe quando o cliente abre o pedido.
// O webhook continua sendo o caminho principal de confirmação.
export async function syncPixPayment(base44, order) {
  if (!order || order.payment_method !== "pix" || order.payment_status === "pago") return order;
  if (!order.stripe_payment_intent_id) return order;

  try {
    const intent = await stripeGet(
      `/payment_intents/${encodeURIComponent(order.stripe_payment_intent_id)}`,
    );
    if (!paymentMatchesOrder(intent, order)) return order;
    return await markOrderPaid(base44, order, "Pagamento Pix confirmado na consulta à Stripe");
  } catch (error) {
    console.log("pix sync failed", error?.message);
    return order;
  }
}