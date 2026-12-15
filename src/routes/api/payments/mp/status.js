import { createFileRoute } from "@tanstack/react-router";
import { isValidAdminRequest } from "@/lib/admin-auth.server";
import { errorResponse } from "@/lib/mp-point/errors";
import { getIntegrationState } from "@/lib/mp-point/service.server";

// Estado da integração Mercado Pago Point exibido no painel (sem tokens).
export const Route = createFileRoute("/api/payments/mp/status")({
  server: {
    handlers: {
      GET: async ({ request, context }) => {
        if (!(await isValidAdminRequest(request))) {
          return Response.json({ error: "Sessão expirada." }, { status: 401 });
        }
        try {
          const state = await getIntegrationState(context.getBase44().asServiceRole);
          return Response.json(state);
        } catch (error) {
          return errorResponse(error);
        }
      },
    },
  },
});