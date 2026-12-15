import { createFileRoute } from "@tanstack/react-router";
import { onlineErrorResponse } from "@/lib/mp-online/errors";
import { checkoutProviders } from "@/lib/mp-online/service.server";

// Provedores realmente disponíveis no checkout. Nunca devolve credenciais privadas.
export const Route = createFileRoute("/api/checkout/providers")({
  server: {
    handlers: {
      GET: async ({ context }) => {
        try {
          const data = await checkoutProviders(context.getBase44().asServiceRole);
          return Response.json(data, {
            headers: { "cache-control": "no-store" },
          });
        } catch (error) {
          return onlineErrorResponse(error);
        }
      },
    },
  },
});