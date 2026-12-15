import { createFileRoute } from "@tanstack/react-router";
import { isValidAdminRequest } from "@/lib/admin-auth.server";

const ENTITIES = new Set([
  "Product",
  "Category",
  "Order",
  "OrderItem",
  "OrderStatusHistory",
  "PosSale",
  "PosSaleItem",
  "StockMovement",
  "CashSession",
  "CashMovement",
  "StoreSettings",
  "CustomerAddress",
  "PaymentProviders",
  "PaymentConfigurations",
  "PhysicalStores",
  "CashRegisters",
  "PaymentTerminals",
  "PaymentOrders",
  "PaymentTransactions",
  "PaymentNotifications",
  "PaymentAuditLogs",
  "User",
]);

// Campos que nunca saem do backend, mesmo para o painel.
const SECRET_FIELDS = ["oauth_access_token", "oauth_refresh_token"];

const redact = (value) => {
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === "object") {
    const clone = { ...value };
    for (const field of SECRET_FIELDS) delete clone[field];
    if (Array.isArray(clone.items)) clone.items = clone.items.map(redact);
    return clone;
  }
  return value;
};

const READ_ONLY = new Set(["User"]);

const WRITE_OPS = new Set([
  "create",
  "update",
  "delete",
  "bulkCreate",
  "bulkUpdate",
  "updateMany",
  "deleteMany",
]);

const OPS = new Set([
  "list",
  "filter",
  "get",
  "count",
  "aggregate",
  "create",
  "update",
  "delete",
  "bulkCreate",
  "bulkUpdate",
  "updateMany",
  "deleteMany",
]);

const fail = (error, status = 400) => Response.json({ error }, { status });

// Dados do painel: a senha administrativa dá acesso, então o backend responde no lugar da conta.
export const Route = createFileRoute("/api/admin/db")({
  server: {
    handlers: {
      POST: async ({ request, context }) => {
        if (!(await isValidAdminRequest(request))) {
          return fail("Sessão expirada. Entre com a senha do painel.", 401);
        }

        const body = await request.json().catch(() => null);
        const entity = String(body?.entity || "");
        const op = String(body?.op || "");
        const args = Array.isArray(body?.args) ? body.args.slice(0, 3) : [];

        if (!ENTITIES.has(entity) || !OPS.has(op)) return fail("Operação não permitida.");
        if (READ_ONLY.has(entity) && WRITE_OPS.has(op)) return fail("Operação não permitida.", 403);

        try {
          const client = context.getBase44().asServiceRole.entities[entity];
          const result = await client[op](...args);
          const safe = entity === "PaymentConfigurations" ? redact(result) : result;
          return Response.json({ result: safe ?? null });
        } catch (error) {
          console.log("admin db:", entity, op, error?.message);
          return fail(error?.message || "Não foi possível concluir a operação.");
        }
      },
    },
  },
});