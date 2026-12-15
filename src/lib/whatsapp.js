import { brl, formatQty } from "@/lib/format";

const PAYMENT_LABELS = {
  pix: "Pix",
  cartao: "Cartão na entrega/retirada",
  dinheiro: "Dinheiro",
};

const DELIVERY_LABELS = {
  entrega: "Entrega em domicílio",
  retirada: "Retirada na loja",
};

export function buildWhatsAppMessage(order) {
  const lines = [];
  lines.push("Olá! Acabei de realizar um pedido pelo catálogo digital.");
  lines.push("");
  lines.push(`PEDIDO: #${order.order_number}`);
  lines.push(`CLIENTE: ${order.customer_name}`);
  lines.push(`TELEFONE: ${order.customer_phone}`);
  lines.push(`ENTREGA: ${DELIVERY_LABELS[order.delivery_type] || order.delivery_type}`);
  lines.push(`PAGAMENTO: ${PAYMENT_LABELS[order.payment_method] || order.payment_method}`);
  if (order.payment_method === "dinheiro" && order.needs_change) {
    lines.push(`TROCO PARA: ${brl(order.change_for_cents || 0)}`);
  }
  lines.push("");
  lines.push("PRODUTOS:");
  (order.items || []).forEach((item) => {
    lines.push(
      `- ${item.product_name} — ${formatQty(item.quantity, item.unit)} — ${brl(item.total_cents)}`,
    );
  });
  lines.push("");
  lines.push(`SUBTOTAL: ${brl(order.subtotal_cents)}`);
  if (order.discount_cents > 0) lines.push(`DESCONTO: - ${brl(order.discount_cents)}`);
  lines.push(`ENTREGA: ${order.delivery_type === "retirada" ? "Retirada na loja" : brl(order.delivery_fee_cents)}`);
  lines.push(`TOTAL: ${brl(order.total_cents)}`);
  lines.push("");
  if (order.delivery_type === "entrega") {
    lines.push(
      `ENDEREÇO: ${order.street}, ${order.street_number}${
        order.complement ? ` - ${order.complement}` : ""
      } - ${order.district}, ${order.city} - CEP ${order.cep}`,
    );
    if (order.reference) lines.push(`REFERÊNCIA: ${order.reference}`);
    if (order.delivery_window) lines.push(`PERÍODO: ${order.delivery_window}`);
  }
  lines.push(`OBSERVAÇÕES: ${order.notes || "Sem observações."}`);
  return lines.join("\n");
}

export function whatsappLink(phone, message) {
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}