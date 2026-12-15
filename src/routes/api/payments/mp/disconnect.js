import { createFileRoute } from "@tanstack/react-router";
import { isValidAdminRequest } from "@/lib/admin-auth.server";
import { errorResponse } from "@/lib/mp-point/errors";
import { disconnect } from "@/lib/mp-point/service.server";

// Desconecta a integração: limpa conta, tokens OAuth e terminal ativo. Não apaga histórico.
export const Route = createFileRoute("/api/payments/mp/disconnect")({
  server: {
    handlers: {
      POST: async ({ request, context }) => {
        if (!(await isValidAdminRequest(request))) {
          return Response.json({ error: "Sessão expirada." }, { status: 401 });
        }
        try {
          await disconnect(context.getBase44().asServiceRole, "painel");
          return Response.json({ ok: true });
        } catch (error) {
          return errorResponse(error);
        }
      },
    },
  },
});