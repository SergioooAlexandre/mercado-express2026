import { createFileRoute } from "@tanstack/react-router";
import { isValidAdminRequest } from "@/lib/admin-auth.server";
import { errorResponse } from "@/lib/mp-point/errors";
import { credentialsState } from "@/lib/mp-point/auth.server";
import { audit, loadConfiguration, saveConfiguration } from "@/lib/mp-point/service.server";

// Salva a configuração da integração. Credenciais nunca entram aqui: vivem nos segredos do app.
export const Route = createFileRoute("/api/payments/mp/connect")({
  server: {
    handlers: {
      POST: async ({ request, context }) => {
        if (!(await isValidAdminRequest(request))) {
          return Response.json({ error: "Sessão expirada." }, { status: 401 });
        }

        const base44 = context.getBase44().asServiceRole;
        try {
          const body = await request.json().catch(() => ({}));
          const environment = body?.environment === "producao" ? "producao" : "teste";
          const current = await loadConfiguration(base44);

          const patch = {
            provider: "mercadopago",
            environment,
            application_id: String(body?.application_id || "").slice(0, 80),
            application_name: String(body?.application_name || "").slice(0, 80),
            store_name: String(body?.store_name || current.store_name || "").slice(0, 80),
            pos_name: String(body?.pos_name || current.pos_name || "").slice(0, 80),
            status:
              environment === "producao" && !credentialsState().webhook_secret
                ? "configurado"
                : current.status === "conectado"
                  ? "conectado"
                  : "configurado",
            printer_width: body?.printer_width === "58" ? "58" : "80",
            print_on_terminal: body?.print_on_terminal !== false,
          };

          const saved = await saveConfiguration(base44, patch);
          await audit(base44, {
            action: "save_configuration",
            actor: "painel",
            environment,
            detail: `Ambiente ${environment} · aplicação ${patch.application_id || "-"}`,
          });

          const { oauth_access_token, oauth_refresh_token, ...safe } = saved;
          return Response.json({ config: safe });
        } catch (error) {
          return errorResponse(error);
        }
      },
    },
  },
});