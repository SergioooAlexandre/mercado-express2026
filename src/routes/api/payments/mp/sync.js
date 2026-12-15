import { createFileRoute } from "@tanstack/react-router";
import { isValidAdminRequest } from "@/lib/admin-auth.server";
import { errorResponse } from "@/lib/mp-point/errors";
import { syncProvider } from "@/lib/mp-point/service.server";

// Sincroniza lojas, caixas e terminais do Mercado Pago para o banco local.
export const Route = createFileRoute("/api/payments/mp/sync")({
  server: {
    handlers: {
      POST: async ({ request, context }) => {
        if (!(await isValidAdminRequest(request))) {
          return Response.json({ error: "Sessão expirada." }, { status: 401 });
        }
        try {
          const result = await syncProvider(context.getBase44().asServiceRole, "painel");
          return Response.json(result);
        } catch (error) {
          return errorResponse(error);
        }
      },
    },
  },
});