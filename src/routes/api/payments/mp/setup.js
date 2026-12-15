import { createFileRoute } from "@tanstack/react-router";
import { isValidAdminRequest } from "@/lib/admin-auth.server";
import { errorResponse } from "@/lib/mp-point/errors";
import { setupStore } from "@/lib/mp-point/service.server";

// Cria loja física e caixa no Mercado Pago quando ainda não existem.
export const Route = createFileRoute("/api/payments/mp/setup")({
  server: {
    handlers: {
      POST: async ({ request, context }) => {
        if (!(await isValidAdminRequest(request))) {
          return Response.json({ error: "Sessão expirada." }, { status: 401 });
        }
        try {
          const body = await request.json().catch(() => ({}));
          const config = await setupStore(
            context.getBase44().asServiceRole,
            { store_name: body?.store_name, pos_name: body?.pos_name },
            "painel",
          );
          return Response.json({ config });
        } catch (error) {
          return errorResponse(error);
        }
      },
    },
  },
});