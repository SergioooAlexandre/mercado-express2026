import { createFileRoute } from "@tanstack/react-router";
import { isValidAdminRequest } from "@/lib/admin-auth.server";
import { errorResponse } from "@/lib/mp-point/errors";
import { presentTransaction } from "@/lib/mp-point/present";
import { refundPaymentOrder } from "@/lib/mp-point/service.server";

// Estorno (total ou parcial) de uma ordem aprovada.
export const Route = createFileRoute("/api/payments/orders/$reference/refund")({
  server: {
    handlers: {
      POST: async ({ request, params, context }) => {
        if (!(await isValidAdminRequest(request))) {
          return Response.json({ error: "Sessão expirada." }, { status: 401 });
        }
        try {
          const body = await request.json().catch(() => ({}));
          const { order, transaction } = await refundPaymentOrder(
            context.getBase44().asServiceRole,
            params.reference,
            body?.amount_cents,
            "painel",
          );
          return Response.json({ order, transaction: presentTransaction(transaction, order) });
        } catch (error) {
          return errorResponse(error);
        }
      },
    },
  },
});