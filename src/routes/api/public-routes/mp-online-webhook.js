import { createFileRoute } from "@tanstack/react-router";
import { SECRETS, secretValue } from "@/lib/mp-online/client.server";
import {
  findOrderByMpOrderId,
  providerState,
  syncMercadoPagoOrder,
} from "@/lib/mp-online/service.server";

const asList = (result) => (Array.isArray(result) ? result : result?.items || []);
const nowIso = () => new Date().toISOString();

const toHex = (buffer) =>
  [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, "0")).join("");

const verifySignature = async (request, dataId) => {
  const secret = secretValue(SECRETS.webhook);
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

// Notificações do checkout online. Nunca confirmam pagamento por si só: reconsultam a ordem
// na API oficial, que é a fonte da verdade.
export const Route = createFileRoute("/api/public-routes/mp-online-webhook")({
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
        const state = await providerState(base44, "mercadopago").catch(() => null);
        const environment = state?.environment || "teste";
        const secretConfigured = Boolean(secretValue(SECRETS.webhook));
        const signatureValid = await verifySignature(request, dataId);

        // Em produção não existe notificação aceita sem assinatura verificada.
        if (environment === "producao" && !secretConfigured) {
          console.log("mp-online webhook: produção sem MP_WEBHOOK_SECRET, notificação recusada");
          return Response.json({ error: "Webhook sem segredo configurado." }, { status: 401 });
        }

        const notification = await base44.entities.PaymentNotifications.create({
          provider: "mercadopago",
          environment,
          event_type: type || "desconhecido",
          external_id: dataId,
          signature_valid: signatureValid,
          status: "recebido",
          received_at: nowIso(),
          attempts: 1,
          payload_summary: `online · ${type} · ${String(body?.action || "")}`.slice(0, 200),
        }).catch(() => null);

        if (secretConfigured && !signatureValid) {
          if (notification) {
            await base44.entities.PaymentNotifications.update(notification.id, {
              status: "erro",
              error: "Assinatura inválida",
              processed_at: nowIso(),
            }).catch(() => null);
          }
          return Response.json({ error: "Assinatura inválida." }, { status: 401 });
        }

        if (!dataId || !["order", "payment"].includes(type)) {
          if (notification) {
            await base44.entities.PaymentNotifications.update(notification.id, {
              status: "ignorado",
              processed_at: nowIso(),
            }).catch(() => null);
          }
          return Response.json({ ok: true });
        }

        try {
          let order = await findOrderByMpOrderId(base44, dataId);
          if (!order && type === "payment") {
            const rows = asList(
              await base44.entities.Order.filter({ mp_payment_id: dataId }, { limit: 1 }),
            );
            order = rows[0] || null;
          }

          if (!order) {
            if (notification) {
              await base44.entities.PaymentNotifications.update(notification.id, {
                status: "ignorado",
                processed_at: nowIso(),
              }).catch(() => null);
            }
            return Response.json({ ok: true });
          }

          await syncMercadoPagoOrder(base44, order);

          if (notification) {
            await base44.entities.PaymentNotifications.update(notification.id, {
              status: "processado",
              order_reference: order.order_number,
              processed_at: nowIso(),
            }).catch(() => null);
          }
        } catch (error) {
          console.log("mp-online webhook failed:", error?.message || error);
          if (notification) {
            await base44.entities.PaymentNotifications.update(notification.id, {
              status: "erro",
              error: String(error?.message || "falha").slice(0, 200),
              processed_at: nowIso(),
            }).catch(() => null);
          }
        }

        return Response.json({ ok: true });
      },
    },
  },
});