import { createFileRoute } from "@tanstack/react-router";
import { isValidAdminRequest } from "@/lib/admin-auth.server";
import { errorResponse } from "@/lib/mp-point/errors";
import { presentTransaction } from "@/lib/mp-point/present";
import { cancelPaymentOrder, refreshPaymentOrder } from "@/lib/mp-point/service.server";

// Consulta (com reconciliação no Mercado Pago) e cancelamento de uma ordem.
export const Route = createFileRoute("/api/payments/orders/$reference")({
  server: {
    handlers: {
      GET: async ({ request, params, context }) => {
        if (!(await isValidAdminRequest(request))) {
          return Response.json({ error: "Sessão expirada." }, { status: 401 });
        }
        try {
          const { order, transaction } = await refreshPaymentOrder(
            context.getBase44().asServiceRole,
            params.reference,
          );
          return Response.json({ order, transaction: presentTransaction(transaction, order) });
        } catch (error) {
          return errorResponse(error);
        }
      },

      DELETE: async ({ request, params, context }) => {
        if (!(await isValidAdminRequest(request))) {
          return Response.json({ error: "Sessão expirada." }, { status: 401 });
        }
        try {
          const { order, transaction } = await cancelPaymentOrder(
            context.getBase44().asServiceRole,
            params.reference,
            "PDV",
          );
          return Response.json({ order, transaction: presentTransaction(transaction, order) });
        } catch (error) {
          return errorResponse(error);
        }
      },
    },
  },
});