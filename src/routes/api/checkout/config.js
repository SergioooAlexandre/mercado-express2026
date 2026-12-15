import { createFileRoute } from "@tanstack/react-router";
import { isValidAdminRequest } from "@/lib/admin-auth.server";
import { onlineErrorResponse } from "@/lib/mp-online/errors";
import { publicKey } from "@/lib/mp-online/client.server";
import {
  loadProviders,
  providerState,
  saveProvider,
} from "@/lib/mp-online/service.server";

const describe = async (base44, provider) => {
  const state = await providerState(base44, provider);
  return {
    provider,
    display_name: state.row?.display_name || provider,
    enabled: Boolean(state.row?.enabled),
    environment: state.environment,
    status: state.row?.status || "nao_configurado",
    account_name: state.row?.account_name || "",
    methods: state.methods,
    credentials: state.credentials,
    public_key: state.credentials.public
      ? provider === "mercadopago"
        ? publicKey(state.environment)
        : "publicável"
      : "",
    last_test_at: state.row?.last_test_at || "",
    last_test_result: state.row?.last_test_result || "",
  };
};

// CONFIGURAÇÕES > PAGAMENTOS ONLINE: estado dos dois provedores.
export const Route = createFileRoute("/api/checkout/config")({
  server: {
    handlers: {
      GET: async ({ request, context }) => {
        if (!(await isValidAdminRequest(request))) {
          return Response.json({ error: "Sessão expirada." }, { status: 401 });
        }
        try {
          const base44 = context.getBase44().asServiceRole;
          await loadProviders(base44);
          const providers = [];
          for (const provider of ["stripe", "mercadopago"]) {
            providers.push(await describe(base44, provider));
          }
          return Response.json({ providers });
        } catch (error) {
          return onlineErrorResponse(error);
        }
      },

      POST: async ({ request, context }) => {
        if (!(await isValidAdminRequest(request))) {
          return Response.json({ error: "Sessão expirada." }, { status: 401 });
        }
        try {
          const body = await request.json().catch(() => ({}));
          const base44 = context.getBase44().asServiceRole;
          await saveProvider(base44, {
            provider: String(body?.provider || ""),
            enabled: Boolean(body?.enabled),
            environment: body?.environment,
          });
          return Response.json({ providers: [await describe(base44, String(body?.provider || ""))] });
        } catch (error) {
          return onlineErrorResponse(error);
        }
      },
    },
  },
});