import { createFileRoute } from "@tanstack/react-router";
import { findOrderByNumber, HttpError } from "@/lib/orders.server";
import { onlineErrorResponse } from "@/lib/mp-online/errors";
import { createMercadoPagoCard } from "@/lib/mp-online/service.server";

// Cartão de crédito pelo Mercado Pago (Checkout Transparente): o token do cartão é
// gerado no navegador com a chave pública e cobrado apenas aqui, no backend.
export const Route = createFileRoute("/api/checkout/mp/card")({
  server: {
    handlers: {
      POST: async ({ request, context }) => {
        try {
          const body = await request.json().catch(() => ({}));
          const orderNumber = String(body?.order_number || "").slice(0, 30);
          if (!orderNumber) throw new HttpError(400, "Pedido inválido.");

          const base44 = context.getBase44();
          const order = await findOrderByNumber(base44, orderNumber);
          if (!order) throw new HttpError(404, "Pedido não encontrado.");
          if (order.payment_provider !== "mercadopago") {
            throw new HttpError(400, "Este pedido não é pago pelo Mercado Pago.");
          }
          if (order.payment_method !== "cartao") {
            throw new HttpError(400, "Este pedido não é por cartão.");
          }

          const result = await createMercadoPagoCard(base44.asServiceRole, order, {
            token: String(body?.token || "").slice(0, 120),
            payment_method_id: String(body?.payment_method_id || "").slice(0, 40),
            issuer_id: String(body?.issuer_id || "").slice(0, 40),
            installments: Number(body?.installments) || 1,
          });

          return Response.json(result);
        } catch (error) {
          if (error instanceof HttpError) {
            return Response.json({ error: error.message }, { status: error.status });
          }
          return onlineErrorResponse(error);
        }
      },
    },
  },
});