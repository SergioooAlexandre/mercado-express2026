import { createFileRoute } from "@tanstack/react-router";
import { stripeRequest } from "@/lib/stripe.server";
import { findOrderByNumber, HttpError } from "@/lib/orders.server";
import { createMercadoPagoPix } from "@/lib/mp-online/service.server";

export const Route = createFileRoute("/api/pix")({
  server: {
    handlers: {
      POST: async ({ request, context }) => {
        try {
          const { orderNumber } = await request.json();
          if (!orderNumber || typeof orderNumber !== "string") {
            throw new HttpError(400, "Pedido inválido.");
          }

          const base44 = context.getBase44();
          const order = await findOrderByNumber(base44, orderNumber);
          if (!order) throw new HttpError(404, "Pedido não encontrado.");
          if (order.payment_method !== "pix") throw new HttpError(400, "Este pedido não é por Pix.");
          if (order.payment_status === "pago") {
            return Response.json({ already_paid: true });
          }
          // Mercado Pago online: mesma resposta, cobrança gerada pelo provedor escolhido.
          if (order.payment_provider === "mercadopago") {
            return Response.json(await createMercadoPagoPix(base44.asServiceRole, order));
          }
          if (order.pix_code && order.pix_expires_at && new Date(order.pix_expires_at) > new Date()) {
            return Response.json({
              pix_code: order.pix_code,
              pix_qr_image: order.pix_qr_image,
              pix_expires_at: order.pix_expires_at,
            });
          }
          if (!order.total_cents || order.total_cents < 100) {
            throw new HttpError(400, "Valor do pedido inválido para cobrança.");
          }

          const params = new URLSearchParams();
          params.set("amount", String(Math.round(order.total_cents)));
          params.set("currency", "brl");
          params.set("payment_method_types[0]", "pix");
          params.set("confirm", "true");
          params.set("payment_method_data[type]", "pix");
          params.set("payment_method_data[billing_details][name]", order.customer_name);
          params.set(
            "payment_method_data[billing_details][email]",
            order.customer_email || `pedido-${order.order_number.toLowerCase()}@mercadoexpress.com.br`,
          );
          params.set("payment_method_data[billing_details][tax_id]", order.customer_cpf || "00000000191");
          params.set("payment_method_data[billing_details][address][line1]", order.street || "Retirada na loja");
          params.set("payment_method_data[billing_details][address][city]", order.city || "Sao Paulo");
          params.set("payment_method_data[billing_details][address][state]", "SP");
          params.set("payment_method_data[billing_details][address][postal_code]", (order.cep || "01310100").replace(/\D/g, ""));
          params.set("payment_method_data[billing_details][address][country]", "BR");
          params.set("metadata[order_number]", order.order_number);
          params.set("metadata[base44_app_id]", process.env.BASE44_APP_ID || "");
          params.set("description", `Pedido ${order.order_number} — Mercado Express`);

          const intent = await stripeRequest("/payment_intents", params);
          const pix = intent.next_action?.pix_display_qr_code;
          if (!pix) throw new HttpError(502, "Não foi possível gerar o QR Code do Pix.");

          const expiresAt = pix.expires_at
            ? new Date(pix.expires_at * 1000).toISOString()
            : new Date(Date.now() + 30 * 60 * 1000).toISOString();

          await base44.asServiceRole.entities.Order.update(order.id, {
            stripe_payment_intent_id: intent.id,
            pix_code: pix.data,
            pix_qr_image: pix.image_url_png || "",
            pix_expires_at: expiresAt,
          });

          return Response.json({
            pix_code: pix.data,
            pix_qr_image: pix.image_url_png || "",
            pix_expires_at: expiresAt,
          });
        } catch (error) {
          const status = error instanceof HttpError ? error.status : 500;
          console.log("pix charge failed", error?.message);
          return Response.json(
            { error: error?.message || "Não foi possível gerar a cobrança Pix." },
            { status },
          );
        }
      },
    },
  },
});