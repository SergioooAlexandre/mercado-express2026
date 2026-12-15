import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Loader2, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { base44Admin as base44, getAdminToken } from "@/lib/admin-db";
import { listOrderHistory, listOrderItems } from "@/lib/admin-api";
import { ORDER_STATUSES, PAYMENT_LABELS, statusLabel, statusTone } from "@/lib/order-status";
import { buildWhatsAppMessage, whatsappLink } from "@/lib/whatsapp";
import { brl, formatDate, formatQty } from "@/lib/format";
import { useSettings } from "@/lib/queries";

export const Route = createFileRoute("/_admin/pedidos/$orderId")({
  head: () => ({ meta: [{ title: "Detalhe do pedido — MERCADO EXPRESS" }] }),
  component: OrderDetailPage,
});

function OrderDetailPage() {
  const { orderId } = Route.useParams();
  const settings = useSettings();
  const [order, setOrder] = useState(null);
  const [items, setItems] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [nextStatus, setNextStatus] = useState("");

  const load = async () => {
    try {
      const record = await base44.entities.Order.get(orderId);
      setOrder(record);
      setNextStatus(record.status);
      const [orderItems, orderHistory] = await Promise.all([
        listOrderItems(orderId),
        listOrderHistory(orderId),
      ]);
      setItems(orderItems);
      setHistory(orderHistory);
    } catch (error) {
      toast.error("Não foi possível carregar o pedido.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [orderId]);

  const applyStatus = async () => {
    if (!order || nextStatus === order.status) return;
    setSaving(true);
    try {
      const response = await fetch("/api/admin/order-status", {
        method: "POST",
        headers: { "content-type": "application/json", "x-admin-token": getAdminToken() },
        body: JSON.stringify({ order_id: order.id, status: nextStatus }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Não foi possível atualizar o status.");
      toast.success(data.released ? "Status atualizado e estoque devolvido" : "Status atualizado");
      await load();
    } catch (error) {
      toast.error(error.message || "Não foi possível atualizar o status.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-sm text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Carregando pedido...
      </div>
    );
  }

  if (!order) {
    return (
      <div className="py-20 text-center">
        <p className="font-heading text-lg font-semibold">Pedido não encontrado</p>
        <Link to="/admin/pedidos" className="mt-3 inline-block text-sm text-[#0F4C36] hover:underline">
          Voltar para pedidos
        </Link>
      </div>
    );
  }

  const message = buildWhatsAppMessage({ ...order, items });

  return (
    <div>
      <Link
        to="/pedidos"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-[#0F4C36]"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Todos os pedidos
      </Link>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-semibold tracking-tight">Pedido #{order.order_number}</h1>
          <p className="text-sm text-muted-foreground">{formatDate(order.created_date)}</p>
        </div>
        <span className={`rounded-full px-3 py-1.5 text-xs font-medium ${statusTone(order.status)}`}>
          {statusLabel(order.status)}
        </span>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-4">
          <section className="rounded-2xl border border-black/5 bg-white p-4">
            <h2 className="font-heading text-base font-semibold">Itens</h2>
            <ul className="mt-3 divide-y divide-black/5 text-sm">
              {items.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div>
                    <p className="font-medium">{item.product_name}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatQty(item.quantity, item.unit)} × {brl(item.unit_price_cents)}
                    </p>
                  </div>
                  <span className="font-semibold">{brl(item.total_cents)}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-3 space-y-1 border-t border-black/5 pt-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Subtotal</dt>
                <dd>{brl(order.subtotal_cents)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Entrega</dt>
                <dd>{order.delivery_fee_cents === 0 ? "Grátis" : brl(order.delivery_fee_cents)}</dd>
              </div>
              <div className="flex justify-between text-base font-semibold">
                <dt>Total</dt>
                <dd>{brl(order.total_cents)}</dd>
              </div>
            </dl>
          </section>

          <section className="rounded-2xl border border-black/5 bg-white p-4">
            <h2 className="font-heading text-base font-semibold">Histórico</h2>
            <ol className="mt-3 space-y-3 text-sm">
              {history.map((entry) => (
                <li key={entry.id} className="flex gap-3">
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#0F4C36]" />
                  <div>
                    <p className="font-medium">{statusLabel(entry.to_status)}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatDate(entry.created_date)} · {entry.note || entry.changed_by || "sistema"}
                    </p>
                  </div>
                </li>
              ))}
              {history.length === 0 && (
                <li className="text-xs text-muted-foreground">Nenhuma alteração registrada.</li>
              )}
            </ol>
          </section>
        </div>

        <div className="space-y-4">
          <section className="rounded-2xl border border-black/5 bg-white p-4 text-sm">
            <h2 className="font-heading text-base font-semibold">Cliente</h2>
            <p className="mt-2 font-medium">{order.customer_name}</p>
            <p className="text-muted-foreground">{order.customer_phone}</p>
            {order.customer_email && <p className="text-muted-foreground">{order.customer_email}</p>}
            {order.customer_cpf && <p className="text-muted-foreground">CPF {order.customer_cpf}</p>}

            <h3 className="mt-4 font-medium">
              {order.delivery_type === "retirada" ? "Retirada na loja" : "Endereço de entrega"}
            </h3>
            {order.delivery_type === "retirada" ? (
              <p className="text-muted-foreground">{settings.address}</p>
            ) : (
              <p className="text-muted-foreground">
                {order.street}, {order.street_number}
                {order.complement ? ` - ${order.complement}` : ""}
                <br />
                {order.district}, {order.city} · CEP {order.cep}
                {order.reference ? <><br />Ref.: {order.reference}</> : null}
              </p>
            )}
            {order.delivery_window && (
              <p className="mt-1 text-xs text-muted-foreground">Período: {order.delivery_window}</p>
            )}
            {order.notes && <p className="mt-2 text-xs text-muted-foreground">Obs.: {order.notes}</p>}

            <h3 className="mt-4 font-medium">Pagamento</h3>
            <p className="text-muted-foreground">
              {PAYMENT_LABELS[order.payment_method] || order.payment_method} · {order.payment_status}
              {order.payment_method === "dinheiro" && order.needs_change
                ? ` · troco para ${brl(order.change_for_cents)}`
                : ""}
            </p>
          </section>

          <section className="rounded-2xl border border-black/5 bg-white p-4">
            <h2 className="font-heading text-base font-semibold">Alterar status</h2>
            <select
              value={nextStatus}
              onChange={(event) => setNextStatus(event.target.value)}
              className="mt-2 h-10 w-full rounded-xl border border-black/10 bg-white px-3 text-sm outline-none"
            >
              {ORDER_STATUSES.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={applyStatus}
              disabled={saving || nextStatus === order.status}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-full bg-[#0F4C36] py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Salvar status
            </button>
            <a
              href={whatsappLink(order.customer_phone, message)}
              target="_blank"
              rel="noreferrer"
              className="mt-2 flex items-center justify-center gap-2 rounded-full border border-black/10 py-2.5 text-sm font-medium"
            >
              <MessageCircle className="h-4 w-4" /> Falar com o cliente
            </a>
          </section>
        </div>
      </div>
    </div>
  );
}