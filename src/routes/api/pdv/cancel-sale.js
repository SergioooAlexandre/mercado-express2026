import { createFileRoute } from "@tanstack/react-router";
import { isValidAdminRequest } from "@/lib/admin-auth.server";

const asList = (result) => (Array.isArray(result) ? result : result?.items || []);
const json = (body, status = 200) => Response.json(body, { status });

// Cancelamento de venda do PDV: devolve o estoque e mantém o histórico original.
export const Route = createFileRoute("/api/pdv/cancel-sale")({
  server: {
    handlers: {
      POST: async ({ request, context }) => {
        if (!(await isValidAdminRequest(request))) {
          return json({ error: "Sessão expirada. Entre com a senha do painel." }, 401);
        }

        let body;
        try {
          body = await request.json();
        } catch {
          return json({ error: "Dados inválidos." }, 400);
        }

        const saleId = String(body?.sale_id || "");
        const reason = String(body?.reason || "").slice(0, 300);
        if (!saleId) return json({ error: "Venda não informada." }, 400);

        const base44 = context.getBase44().asServiceRole;
        const sale = asList(await base44.entities.PosSale.filter({ id: saleId }, { limit: 1 }))[0];
        if (!sale) return json({ error: "Venda não encontrada." }, 404);
        if (sale.status === "cancelada") return json({ sale, duplicate: true });

        const items = asList(await base44.entities.PosSaleItem.filter({ sale_id: saleId }));
        const operator = String(body?.operator_name || "Administrador").slice(0, 120);
        const movements = [];

        for (const item of items) {
          if (!item.product_id) continue;
          const product = asList(
            await base44.entities.Product.filter({ id: item.product_id }, { limit: 1 }),
          )[0];
          if (!product) continue;
          const before = Number(product.stock) || 0;
          await base44.entities.Product.update(item.product_id, {
            stock: Math.round((before + Number(item.quantity)) * 1000) / 1000,
          });
          movements.push({
            product_id: item.product_id,
            product_name: item.product_name,
            type: "cancelamento",
            origin: "pdv",
            quantity: item.quantity,
            previous_stock: before,
            new_stock: Math.round((before + Number(item.quantity)) * 1000) / 1000,
            reference: sale.sale_number,
            note: `Cancelamento da venda ${sale.sale_number}`,
            operator,
          });
        }

        if (movements.length) await base44.entities.StockMovement.bulkCreate(movements);

        const updated = await base44.entities.PosSale.update(saleId, {
          status: "cancelada",
          canceled_reason: reason,
          canceled_by: operator,
          canceled_at: new Date().toISOString(),
        });

        if (sale.cash_session_id) {
          const session = asList(
            await base44.entities.CashSession.filter({ id: sale.cash_session_id }, { limit: 1 }),
          )[0];
          if (session) {
            const payments = Array.isArray(sale.payments) ? sale.payments : [];
            const sum = (method) =>
              payments
                .filter((payment) => payment.method === method)
                .reduce((acc, payment) => acc + (payment.amount_cents || 0), 0);
            await base44.entities.CashSession.update(session.id, {
              sales_count: Math.max(0, (session.sales_count || 0) - 1),
              sales_total_cents: Math.max(0, (session.sales_total_cents || 0) - (sale.total_cents || 0)),
              cash_total_cents: Math.max(0, (session.cash_total_cents || 0) - sum("dinheiro")),
              pix_total_cents: Math.max(0, (session.pix_total_cents || 0) - sum("pix")),
              debit_total_cents: Math.max(0, (session.debit_total_cents || 0) - sum("debito")),
              credit_total_cents: Math.max(0, (session.credit_total_cents || 0) - sum("credito")),
            });
            await base44.entities.CashMovement.create({
              cash_session_id: session.id,
              type: "cancelamento",
              amount_cents: -(sale.total_cents || 0),
              note: `Cancelamento ${sale.sale_number}: ${reason || "sem motivo informado"}`,
              operator_name: operator,
            });
          }
        }

        return json({ sale: updated });
      },
    },
  },
});