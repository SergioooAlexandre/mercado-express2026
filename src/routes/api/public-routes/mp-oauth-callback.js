import { createFileRoute } from "@tanstack/react-router";
import { exchangeCodeForToken, verifyOAuthState } from "@/lib/mp-point/auth.server";
import { audit, loadConfiguration, saveConfiguration } from "@/lib/mp-point/service.server";

// Retorno do OAuth do Mercado Pago: troca o código por token no backend e guarda na configuração.
// O token nunca é enviado ao navegador: o retorno é um redirecionamento para o painel.
export const Route = createFileRoute("/api/public-routes/mp-oauth-callback")({
  server: {
    handlers: {
      GET: async ({ request, context }) => {
        const url = new URL(request.url);
        const origin = (
          request.headers.get("Base44-Api-Url") ||
          request.headers.get("base44-api-url") ||
          url.origin
        ).replace(/\/+$/, "");
        const code = url.searchParams.get("code") || "";
        const error = url.searchParams.get("error") || "";

        if (error || !code) {
          return Response.redirect(
            `${origin}/integracoes/mercado-pago-point?oauth=erro`,
            302,
          );
        }

        // Só aceita retornos iniciados por este app (estado assinado e dentro da validade).
        if (!(await verifyOAuthState(url.searchParams.get("state") || ""))) {
          return Response.redirect(
            `${origin}/integracoes/mercado-pago-point?oauth=erro`,
            302,
          );
        }

        const base44 = context.getBase44().asServiceRole;
        try {
          const token = await exchangeCodeForToken({
            code,
            redirectUri: `${origin}/api/public-routes/mp-oauth-callback`,
          });
          const config = await loadConfiguration(base44);
          await saveConfiguration(base44, {
            oauth_connected: true,
            oauth_access_token: token.access_token,
            oauth_refresh_token: token.refresh_token,
            oauth_scope: token.scope,
            oauth_expires_at: token.expires_at,
            status: "configurado",
          });
          await audit(base44, {
            action: "oauth_connect",
            actor: "painel",
            environment: config.environment || "teste",
            detail: `Conta ${token.user_id || "-"} autorizada via OAuth`,
          });
          return Response.redirect(
            `${origin}/integracoes/mercado-pago-point?oauth=ok`,
            302,
          );
        } catch (failure) {
          console.log("mp oauth callback failed:", failure?.message || failure);
          return Response.redirect(
            `${origin}/integracoes/mercado-pago-point?oauth=erro`,
            302,
          );
        }
      },
    },
  },
});