import { createFileRoute } from "@tanstack/react-router";
import { isValidAdminRequest } from "@/lib/admin-auth.server";
import { buildAuthorizationUrl } from "@/lib/mp-point/auth.server";
import { errorResponse } from "@/lib/mp-point/errors";

// Devolve a URL oficial de autorização OAuth do Mercado Pago.
export const Route = createFileRoute("/api/payments/mp/oauth")({
  server: {
    handlers: {
      GET: async ({ request, context }) => {
        if (!(await isValidAdminRequest(request))) {
          return Response.json({ error: "Sessão expirada." }, { status: 401 });
        }
        try {
          const origin = (
            request.headers.get("Base44-Api-Url") ||
            request.headers.get("base44-api-url") ||
            ""
          ).replace(/\/+$/, "");
          if (!origin) {
            return Response.json(
              { error: "Origem do app não identificada para o retorno do OAuth." },
              { status: 400 },
            );
          }
          const url = await buildAuthorizationUrl({ origin });
          return Response.json({ url });
        } catch (error) {
          return errorResponse(error);
        }
      },
    },
  },
});