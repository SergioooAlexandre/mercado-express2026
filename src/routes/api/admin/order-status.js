import { createFileRoute } from "@tanstack/react-router";
import { isValidAdminRequest } from "@/lib/admin-auth.server";
import { cancelOrder } from "@/lib/orders.server";

const STATUSES = [
  "aguardando_pagamento",
  "pedido_recebido",
  "pagamento_confirmado",
  "em_preparacao",
  "pronto_retirada",
  "saiu_entrega",
  "entregue",
  "cancelado",
];

// Alteração de status do pedido pelo painel. Cancelamento devolve o estoque uma única vez.
export const Route = createFileRoute("/api/admin/order-status")({
  server: {
    handlers: {
      POST: async ({ request, context }) => {
        if (!(await isValidAdminRequest(request))) {
          return Response.json({ error: "Sessão expirada." }, { status: 401 });
        }

        const body = await request.json().catch(() => ({}));
        const orderId = String(body?.order_id || "");
        const status = String(body?.status || "");
        if (!STATUSES.includes(status)) {
          return Response.json({ error: "Status inválido." }, { status: 400 });
        }

        const base44 = context.getBase44().asServiceRole;
        const order = orderId
          ? await base44.entities.Order.get(orderId).catch(() => null)
          : null;
        if (!order) return Response.json({ error: "Pedido não encontrado." }, { status: 404 });

        if (status === "cancelado") {
          if (order.status === "cancelado") return Response.json({ order, released: false });
          const result = await cancelOrder(base44, order, "Cancelado pelo painel");
          return Response.json(result);
        }

        const updated = await base44.entities.Order.update(order.id, { status });
        await base44.entities.OrderStatusHistory.create({
          order_id: order.id,
          order_number: order.order_number,
          from_status: order.status,
          to_status: status,
          note: "Status alterado pelo painel",
          changed_by: "painel administrativo",
        });
        return Response.json({ order: updated, released: false });
      },
    },
  },
});