import { createFileRoute } from "@tanstack/react-router";
import { isValidAdminRequest } from "@/lib/admin-auth.server";
import { errorResponse } from "@/lib/mp-point/errors";
import { activateTerminal } from "@/lib/mp-point/service.server";

// Associa uma maquininha Point ao caixa e coloca o equipamento em modo PDV.
export const Route = createFileRoute("/api/payments/mp/terminal")({
  server: {
    handlers: {
      POST: async ({ request, context }) => {
        if (!(await isValidAdminRequest(request))) {
          return Response.json({ error: "Sessão expirada." }, { status: 401 });
        }
        try {
          const body = await request.json().catch(() => ({}));
          const terminal = await activateTerminal(
            context.getBase44().asServiceRole,
            { device_id: body?.device_id, label: body?.label },
            "painel",
          );
          return Response.json({ terminal });
        } catch (error) {
          return errorResponse(error);
        }
      },
    },
  },
});