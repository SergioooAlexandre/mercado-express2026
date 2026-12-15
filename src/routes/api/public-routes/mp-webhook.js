import { createFileRoute } from "@tanstack/react-router";
import { SECRET_NAMES } from "@/lib/mp-point/endpoints";
import { secretValue } from "@/lib/mp-point/auth.server";
import {
  loadConfiguration,
  markNotification,
  reconcileOrderByExternalId,
  recordNotification,
} from "@/lib/mp-point/service.server";

const toHex = (buffer) =>
  [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, "0")).join("");

// Validação da assinatura oficial (x-signature) do Mercado Pago.
const verifySignature = async (request, dataId) => {
  const secret = secretValue(SECRET_NAMES.webhookSecret);
  if (!secret || !dataId) return false;

  const signature = request.headers.get("x-signature") || "";
  const requestId = request.headers.get("x-request-id") || "";
  const parts = {};
  for (const chunk of signature.split(",")) {
    const [key, value] = chunk.split("=").map((piece) => piece.trim());
    if (key && value) parts[key] = value;
  }
  if (!parts.ts || !parts.v1) return false;

  const manifest = `id:${dataId};request-id:${requestId};ts:${parts.ts};`;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(manifest));
  return toHex(mac) === String(parts.v1).toLowerCase();
};

// Notificações do Mercado Pago. Nunca alteram estado por si só: apenas reconsultam a ordem
// na API oficial, que é a fonte da verdade.
export const Route = createFileRoute("/api/public-routes/mp-webhook")({
  server: {
    handlers: {
      GET: async () => Response.json({ ok: true }),

      POST: async ({ request, context }) => {
        const url = new URL(request.url);
        const raw = await request.text();
        let body = {};
        try {
          body = raw ? JSON.parse(raw) : {};
        } catch {
          body = {};
        }

        const type = String(body?.type || url.searchParams.get("type") || "").toLowerCase();
        const dataId = String(body?.data?.id || url.searchParams.get("data.id") || "");
        const base44 = context.getBase44().asServiceRole;
        const config = await loadConfiguration(base44).catch(() => null);
        const environment = config?.environment === "producao" ? "producao" : "teste";
        const secretConfigured = Boolean(secretValue(SECRET_NAMES.webhookSecret));
        const signatureValid = await verifySignature(request, dataId);

        // Em produção não existe notificação aceita sem assinatura verificada.
        if (environment === "producao" && !secretConfigured) {
          console.log("mp-point webhook: produção sem MP_WEBHOOK_SECRET, notificação recusada");
          return Response.json({ error: "Webhook sem segredo configurado." }, { status: 401 });
        }

        const notification = await recordNotification(base44, {
          environment,
          event_type: type || "desconhecido",
          external_id: dataId,
          signature_valid: signatureValid,
          status: "recebido",
          payload_summary: JSON.stringify({
            type,
            action: String(body?.action || ""),
            id: dataId,
          }).slice(0, 400),
        });

        if (secretConfigured && !signatureValid) {
          await markNotification(base44, notification?.id, {
            status: "erro",
            error: "Assinatura inválida",
          });
          return Response.json({ error: "Assinatura inválida." }, { status: 401 });
        }

        if (!dataId || !["order", "payment"].includes(type)) {
          await markNotification(base44, notification?.id, { status: "ignorado" });
          return Response.json({ ok: true });
        }

        try {
          if (type === "order") {
            const result = await reconcileOrderByExternalId(base44, dataId);
            await markNotification(base44, notification?.id, {
              status: result ? "processado" : "ignorado",
              order_reference: result?.order?.reference || "",
            });
          } else {
            await markNotification(base44, notification?.id, { status: "ignorado" });
          }
        } catch (error) {
          console.log("mp webhook reconcile failed:", error?.message || error);
          await markNotification(base44, notification?.id, {
            status: "erro",
            error: String(error?.message || "falha").slice(0, 200),
          });
        }

        return Response.json({ ok: true });
      },
    },
  },
});