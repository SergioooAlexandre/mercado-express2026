import { createFileRoute } from "@tanstack/react-router";
import {
  buildOrderLines,
  computeTotals,
  createOrderRecord,
  HttpError,
  loadSettings,
  publicOrder,
  validateCustomer,
} from "@/lib/orders.server";
import { enabledProviderIds } from "@/lib/mp-online/service.server";

export const Route = createFileRoute("/api/orders/")({
  server: {
    handlers: {
      POST: async ({ request, context }) => {
        try {
          const payload = await request.json();
          const base44 = context.getBase44();
          const settings = await loadSettings(base44);
          const customer = validateCustomer(payload);

          // Provedor de pagamento online: só aceita o que está realmente habilitado.
          const provider = ["stripe", "mercadopago"].includes(payload.payment_provider)
            ? payload.payment_provider
            : "na_entrega";
          if (provider !== "na_entrega") {
            const enabled = await enabledProviderIds(base44.asServiceRole);
            if (!enabled.includes(provider)) {
              throw new HttpError(400, "Este meio de pagamento não está disponível no momento.");
            }
            if (!["pix", "cartao"].includes(payload.payment_method)) {
              throw new HttpError(400, "Forma de pagamento inválida para pagamento online.");
            }
          }

          const lines = await buildOrderLines(base44, payload.items);
          const { subtotal, fee, total } = computeTotals(
            lines,
            settings,
            customer.delivery_type,
            customer.district,
          );

          const order = await createOrderRecord(base44, {
            customer,
            lines,
            subtotal,
            fee,
            total,
            paymentMethod: payload.payment_method,
            paymentProvider: provider,
          });

          return Response.json(publicOrder(order, order.items));
        } catch (error) {
          const status = error instanceof HttpError ? error.status : 500;
          console.log("create order failed", error?.message);
          return Response.json(
            { error: error instanceof HttpError ? error.message : "Não foi possível registrar o pedido." },
            { status },
          );
        }
      },
    },
  },
});