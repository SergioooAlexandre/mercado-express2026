import { createFileRoute } from "@tanstack/react-router";
import { isValidAdminRequest } from "@/lib/admin-auth.server";
import { errorResponse } from "@/lib/mp-point/errors";
import { presentTransaction } from "@/lib/mp-point/present";
import { createPaymentOrder, listPaymentOrders } from "@/lib/mp-point/service.server";

// Criação da ordem de pagamento Point (API de Orders) e listagem para conciliação.
export const Route = createFileRoute("/api/payments/orders")({
  server: {
    handlers: {
      GET: async ({ request, context }) => {
        if (!(await isValidAdminRequest(request))) {
          return Response.json({ error: "Sessão expirada." }, { status: 401 });
        }
        try {
          const orders = await listPaymentOrders(context.getBase44().asServiceRole, { limit: 40 });
          return Response.json({ orders });
        } catch (error) {
          return errorResponse(error);
        }
      },

      POST: async ({ request, context }) => {
        if (!(await isValidAdminRequest(request))) {
          return Response.json({ error: "Sessão expirada." }, { status: 401 });
        }
        try {
          const body = await request.json().catch(() => ({}));
          const { order, transaction } = await createPaymentOrder(
            context.getBase44().asServiceRole,
            body,
          );
          return Response.json({ order, transaction: presentTransaction(transaction, order) });
        } catch (error) {
          return errorResponse(error);
        }
      },
    },
  },
});