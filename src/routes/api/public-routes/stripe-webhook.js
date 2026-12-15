import { createFileRoute } from "@tanstack/react-router";
import { verifyStripeSignature, webhookSecret } from "@/lib/stripe.server";
import { asList, markOrderPaid, recordHistory } from "@/lib/orders.server";
import { paymentMatchesOrder } from "@/lib/payment-sync.server";

export const Route = createFileRoute("/api/public-routes/stripe-webhook")({
  server: {
    handlers: {
      POST: async ({ request, context }) => {
        const rawBody = await request.text();
        const signature = request.headers.get("stripe-signature");
        const secret = webhookSecret();

        if (!secret) {
          console.log("stripe webhook: missing signing secret");
          return Response.json({ error: "Webhook não configurado." }, { status: 503 });
        }
        const valid = await verifyStripeSignature(rawBody, signature, secret);
        if (!valid) {
          console.log("stripe webhook: invalid signature");
          return Response.json({ error: "Assinatura inválida." }, { status: 400 });
        }

        let event;
        try {
          event = JSON.parse(rawBody);
        } catch {
          return Response.json({ error: "Payload inválido." }, { status: 400 });
        }

        const base44 = context.getBase44();
        const intent = event?.data?.object;
        const paymentIntentId = intent?.id;

        if (!paymentIntentId) return Response.json({ received: true });

        const orders = asList(
          await base44.asServiceRole.entities.Order.filter({
            stripe_payment_intent_id: paymentIntentId,
          }),
        );
        const order = orders[0];
        if (!order) return Response.json({ received: true });

        if (event.type === "payment_intent.succeeded") {
          if (!paymentMatchesOrder(intent, order)) {
            console.log(
              "stripe webhook: payment mismatch",
              intent?.amount_received,
              intent?.currency,
              order.total_cents,
            );
            return Response.json({ received: true });
          }
          await markOrderPaid(base44, order, "Pagamento Pix confirmado pela Stripe");
        }

        if (event.type === "payment_intent.payment_failed") {
          await base44.asServiceRole.entities.Order.update(order.id, { payment_status: "falhou" });
          await recordHistory(base44, order, order.status, "Pagamento Pix recusado pela Stripe", order.status);
        }

        return Response.json({ received: true });
      },
    },
  },
});