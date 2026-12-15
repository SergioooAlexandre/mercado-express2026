export const ORDER_STATUSES = [
  { value: "aguardando_pagamento", label: "Aguardando pagamento", tone: "bg-amber-100 text-amber-800" },
  { value: "pedido_recebido", label: "Pedido recebido", tone: "bg-sky-100 text-sky-800" },
  { value: "pagamento_confirmado", label: "Pagamento confirmado", tone: "bg-emerald-100 text-emerald-800" },
  { value: "em_preparacao", label: "Em preparação", tone: "bg-violet-100 text-violet-800" },
  { value: "pronto_retirada", label: "Pronto para retirada", tone: "bg-pink-100 text-pink-800" },
  { value: "saiu_entrega", label: "Saiu para entrega", tone: "bg-blue-100 text-blue-800" },
  { value: "entregue", label: "Entregue", tone: "bg-emerald-100 text-emerald-800" },
  { value: "cancelado", label: "Cancelado", tone: "bg-rose-100 text-rose-800" },
];

export const statusLabel = (value) =>
  ORDER_STATUSES.find((status) => status.value === value)?.label || value;

export const statusTone = (value) =>
  ORDER_STATUSES.find((status) => status.value === value)?.tone || "bg-muted text-foreground";

export const PAYMENT_LABELS = {
  pix: "Pix",
  cartao: "Cartão",
  dinheiro: "Dinheiro",
};