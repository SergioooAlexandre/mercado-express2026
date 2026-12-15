import { createFileRoute } from "@tanstack/react-router";
import { isValidAdminRequest } from "@/lib/admin-auth.server";

const asList = (result) => (Array.isArray(result) ? result : result?.items || []);
const round3 = (value) => Math.round(Number(value) * 1000) / 1000;
const json = (body, status = 200) => Response.json(body, { status });

const METHODS = ["dinheiro", "pix", "debito", "credito"];

const saleNumber = () => {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let code = "";
  for (const byte of bytes) code += alphabet[byte % alphabet.length];
  return `V-${code}`;
};

// Venda presencial do PDV: valida estoque, baixa, registra venda e movimentações.
export const Route = createFileRoute("/api/pdv/sales")({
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

        const clientRequestId = String(body?.client_request_id || "").slice(0, 80);
        if (!clientRequestId) return json({ error: "Requisição sem identificador." }, 400);

        const base44 = context.getBase44().asServiceRole;

        const previous = asList(
          await base44.entities.PosSale.filter({ client_request_id: clientRequestId }, { limit: 1 }),
        );
        if (previous[0]) return json({ sale: previous[0], duplicate: true });

        const rawItems = Array.isArray(body?.items) ? body.items.slice(0, 200) : [];
        if (!rawItems.length) return json({ error: "Nenhum item na venda." }, 400);

        const payments = (Array.isArray(body?.payments) ? body.payments : [])
          .map((payment) => ({
            method: METHODS.includes(payment?.method) ? payment.method : "dinheiro",
            amount_cents: Math.max(0, Math.round(Number(payment?.amount_cents) || 0)),
          }))
          .filter((payment) => payment.amount_cents > 0);
        if (!payments.length) return json({ error: "Informe a forma de pagamento." }, 400);

        const ids = [...new Set(rawItems.map((item) => String(item?.product_id || "")))].filter(Boolean);
        if (!ids.length) return json({ error: "Produtos inválidos." }, 400);

        const products = asList(await base44.entities.Product.filter({ id: { $in: ids } }));
        const byId = new Map(products.map((product) => [product.id, product]));

        // Agrupa linhas do mesmo produto para não baixar estoque em duplicidade.
        const grouped = new Map();
        for (const item of rawItems) {
          const product = byId.get(String(item?.product_id || ""));
          if (!product) return json({ error: "Um dos produtos não existe mais no catálogo." }, 400);
          const quantity = round3(item?.quantity);
          if (!(quantity > 0)) return json({ error: `Quantidade inválida para ${product.name}.` }, 400);
          const discount = Math.max(0, Math.round(Number(item?.discount_cents) || 0));
          const current = grouped.get(product.id) || { product, quantity: 0, discount_cents: 0 };
          current.quantity = round3(current.quantity + quantity);
          current.discount_cents += discount;
          grouped.set(product.id, current);
        }

        const lines = [...grouped.values()].map((line) => {
          const unitPrice = line.product.promo_price_cents ?? line.product.price_cents ?? 0;
          const gross = Math.round(unitPrice * line.quantity);
          const discount = Math.min(line.discount_cents, gross);
          return {
            product: line.product,
            quantity: line.quantity,
            unit_price_cents: unitPrice,
            discount_cents: discount,
            total_cents: gross - discount,
          };
        });

        const subtotal = lines.reduce((sum, line) => sum + line.unit_price_cents * line.quantity, 0);
        const discountTotal = lines.reduce((sum, line) => sum + line.discount_cents, 0);
        const total = lines.reduce((sum, line) => sum + line.total_cents, 0);

        // Pagamento integrado: a cobrança é validada no Mercado Pago, nunca no navegador.
        let integratedPayment = null;
        const paymentRecordId = String(body?.payment_id || "").slice(0, 64);
        if (paymentRecordId) {
          let record = null;
          try {
            record = asList(
              await base44.entities.PaymentTransactions.filter({ id: paymentRecordId }, { limit: 1 }),
            )[0];
          } catch {
            record = null;
          }
          if (!record) return json({ error: "Cobrança não encontrada." }, 400);
          if (record.consumed) return json({ error: "Esta cobrança já foi usada em outra venda." }, 409);
          if (record.status !== "approved") {
            return json({ error: "Pagamento ainda não aprovado pela operadora." }, 409);
          }
          if (Number(record.amount_cents) !== total) {
            return json({ error: "Valor da cobrança diferente do total da venda." }, 400);
          }
          integratedPayment = record;
          payments.splice(0, payments.length, {
            method:
              record.method === "pix"
                ? "pix"
                : record.method === "debito"
                  ? "debito"
                  : "credito",
            amount_cents: total,
          });
        }

        const paid = payments.reduce((sum, payment) => sum + payment.amount_cents, 0);
        if (paid < total) return json({ error: "Valor pago menor que o total da venda." }, 400);
        const received = Math.max(paid, Math.round(Number(body?.received_cents) || 0));
        const change = Math.max(0, received - total);

        const applied = [];
        for (const line of lines) {
          const before = Number(line.product.stock) || 0;
          if (before < line.quantity) {
            for (const entry of applied) {
              await base44.entities.Product
                .updateMany({ id: entry.product_id }, { $inc: { stock: entry.quantity } })
                .catch(() => {});
            }
            return json({ error: `Estoque insuficiente para ${line.product.name}.` }, 409);
          }
          await base44.entities.Product.updateMany(
            { id: line.product.id, stock: { $gte: line.quantity } },
            { $inc: { stock: -line.quantity } },
          );
          const updated = asList(await base44.entities.Product.filter({ id: line.product.id }, { limit: 1 }))[0];
          const newStock = Number(updated?.stock) || 0;
          if (newStock >= before) {
            for (const entry of applied) {
              await base44.entities.Product
                .updateMany({ id: entry.product_id }, { $inc: { stock: entry.quantity } })
                .catch(() => {});
            }
            return json({ error: `Estoque insuficiente para ${line.product.name}.` }, 409);
          }
          applied.push({
            product_id: line.product.id,
            product_name: line.product.name,
            quantity: line.quantity,
            previous_stock: before,
            new_stock: newStock,
          });
        }

        const number = saleNumber();
        const summary = payments
          .map((payment) => `${PAYMENT_LABEL[payment.method]} ${(payment.amount_cents / 100).toFixed(2)}`)
          .join(" + ");

        let sale;
        try {
          sale = await base44.entities.PosSale.create({
            sale_number: number,
            client_request_id: clientRequestId,
            cash_session_id: String(body?.cash_session_id || ""),
            operator_name: String(body?.operator_name || "Operador").slice(0, 120),
            customer_name: String(body?.customer_name || "").slice(0, 120),
            customer_phone: String(body?.customer_phone || "").replace(/\D/g, "").slice(0, 15),
            origin: "pdv",
            items_count: lines.length,
            subtotal_cents: subtotal,
            discount_cents: discountTotal,
            total_cents: total,
            received_cents: received,
            change_cents: change,
            payments,
            payment_summary: summary,
            status: "concluida",
            note: String(body?.note || "").slice(0, 300),
          });

          await base44.entities.PosSaleItem.bulkCreate(
            lines.map((line) => ({
              sale_id: sale.id,
              sale_number: number,
              product_id: line.product.id,
              product_name: line.product.name,
              barcode: line.product.barcode || "",
              unit: line.product.unit || "un",
              quantity: line.quantity,
              unit_price_cents: line.unit_price_cents,
              discount_cents: line.discount_cents,
              total_cents: line.total_cents,
            })),
          );

          await base44.entities.StockMovement.bulkCreate(
            applied.map((entry) => ({
              product_id: entry.product_id,
              product_name: entry.product_name,
              type: "venda",
              origin: "pdv",
              quantity: entry.quantity,
              previous_stock: entry.previous_stock,
              new_stock: entry.new_stock,
              reference: number,
              note: "Venda presencial no PDV",
              operator: sale.operator_name,
            })),
          );
          if (integratedPayment) {
            await base44.entities.PaymentTransactions.update(integratedPayment.id, {
              sale_id: sale.id,
              sale_number: number,
              consumed: true,
              status: "approved",
            });
          }
        } catch (error) {
          for (const entry of applied) {
            await base44.entities.Product
              .updateMany({ id: entry.product_id }, { $inc: { stock: entry.quantity } })
              .catch(() => {});
          }
          return json({ error: error?.message || "Não foi possível registrar a venda." }, 500);
        }

        if (sale.cash_session_id) {
          const session = asList(
            await base44.entities.CashSession.filter({ id: sale.cash_session_id }, { limit: 1 }),
          )[0];
          if (session) {
            const sum = (method) =>
              payments.filter((payment) => payment.method === method).reduce((acc, payment) => acc + payment.amount_cents, 0);
            await base44.entities.CashSession.update(session.id, {
              sales_count: (session.sales_count || 0) + 1,
              sales_total_cents: (session.sales_total_cents || 0) + total,
              cash_total_cents: (session.cash_total_cents || 0) + sum("dinheiro"),
              pix_total_cents: (session.pix_total_cents || 0) + sum("pix"),
              debit_total_cents: (session.debit_total_cents || 0) + sum("debito"),
              credit_total_cents: (session.credit_total_cents || 0) + sum("credito"),
            });
            await base44.entities.CashMovement.create({
              cash_session_id: session.id,
              type: "venda",
              amount_cents: total,
              note: `Venda ${number}`,
              operator_name: sale.operator_name,
            });
          }
        }

        return json({ sale });
      },
    },
  },
});

const PAYMENT_LABEL = {
  dinheiro: "Dinheiro",
  pix: "Pix",
  debito: "Débito",
  credito: "Crédito",
};