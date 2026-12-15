import { createFileRoute } from "@tanstack/react-router";
import { isValidAdminRequest } from "@/lib/admin-auth.server";
import { onlineErrorResponse } from "@/lib/mp-online/errors";
import { testProvider } from "@/lib/mp-online/service.server";

// Teste real de conexão do provedor escolhido.
export const Route = createFileRoute("/api/checkout/config/test")({
  server: {
    handlers: {
      POST: async ({ request, context }) => {
        if (!(await isValidAdminRequest(request))) {
          return Response.json({ error: "Sessão expirada." }, { status: 401 });
        }
        try {
          const body = await request.json().catch(() => ({}));
          const provider = String(body?.provider || "");
          if (!["stripe", "mercadopago"].includes(provider)) {
            return Response.json({ error: "Provedor inválido." }, { status: 400 });
          }
          const result = await testProvider(context.getBase44().asServiceRole, provider);
          return Response.json(result);
        } catch (error) {
          return onlineErrorResponse(error);
        }
      },
    },
  },
});