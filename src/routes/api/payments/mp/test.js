import { createFileRoute } from "@tanstack/react-router";
import { isValidAdminRequest } from "@/lib/admin-auth.server";
import { errorResponse } from "@/lib/mp-point/errors";
import { testConnection } from "@/lib/mp-point/service.server";

// Teste real de conexão: valida o token, a conta e a lista de terminais.
export const Route = createFileRoute("/api/payments/mp/test")({
  server: {
    handlers: {
      POST: async ({ request, context }) => {
        if (!(await isValidAdminRequest(request))) {
          return Response.json({ error: "Sessão expirada." }, { status: 401 });
        }
        try {
          const result = await testConnection(context.getBase44().asServiceRole, "painel");
          return Response.json(result);
        } catch (error) {
          return errorResponse(error);
        }
      },
    },
  },
});