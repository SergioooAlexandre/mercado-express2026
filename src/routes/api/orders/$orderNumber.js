import { createFileRoute } from "@tanstack/react-router";
import {
  expireUnpaidOrder,
  findOrderByNumber,
  findOrderItems,
  HttpError,
  publicOrder,
} from "@/lib/orders.server";
import { syncOrderPayment } from "@/lib/payment-sync.server";

export const Route = createFileRoute("/api/orders/$orderNumber")({
  server: {
    handlers: {
      GET: async ({ params, context }) => {
        try {
          const base44 = context.getBase44();
          const found = await findOrderByNumber(base44, params.orderNumber);
          if (!found) throw new HttpError(404, "Pedido não encontrado.");
          // Reconcilia com o provedor primeiro: pagamento confirmado nunca é cancelado.
          const synced = await syncOrderPayment(base44, found);
          // Pix vencido e não pago libera o estoque reservado, uma única vez.
          const order = await expireUnpaidOrder(base44, synced);
          const items = await findOrderItems(base44, order.id);
          return Response.json(publicOrder(order, items));
        } catch (error) {
          const status = error instanceof HttpError ? error.status : 500;
          return Response.json(
            { error: error instanceof HttpError ? error.message : "Não foi possível carregar o pedido." },
            { status },
          );
        }
      },
    },
  },
});