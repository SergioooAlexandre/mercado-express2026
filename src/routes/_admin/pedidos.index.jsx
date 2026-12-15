import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { listOrders } from "@/lib/admin-api";
import { ORDER_STATUSES, PAYMENT_LABELS, statusLabel, statusTone } from "@/lib/order-status";
import { brl, formatDate } from "@/lib/format";

export const Route = createFileRoute("/_admin/pedidos/")({
  head: () => ({ meta: [{ title: "Pedidos — MERCADO EXPRESS" }] }),
  component: OrdersPage,
});

function OrdersPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("");
  const [term, setTerm] = useState("");

  useEffect(() => {
    listOrders()
      .then(setOrders)
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const search = term.trim().toLowerCase();
    return orders.filter((order) => {
      const matchesStatus = !status || order.status === status;
      const matchesTerm =
        !search ||
        order.order_number.toLowerCase().includes(search) ||
        (order.customer_name || "").toLowerCase().includes(search) ||
        (order.customer_phone || "").includes(search);
      return matchesStatus && matchesTerm;
    });
  }, [orders, status, term]);

  return (
    <div>
      <h1 className="font-heading text-2xl font-semibold tracking-tight">Pedidos</h1>
      <p className="text-sm text-muted-foreground">{orders.length} pedidos no total</p>

      <div className="mt-5 flex flex-wrap gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            placeholder="Buscar por número, cliente ou telefone"
            className="h-10 w-full rounded-xl border border-black/10 bg-white pl-9 pr-3 text-sm outline-none focus:border-[#0F4C36]"
          />
        </div>
        <select
          value={status}
          onChange={(event) => setStatus(event.target.value)}
          className="h-10 rounded-xl border border-black/10 bg-white px-3 text-sm outline-none"
        >
          <option value="">Todos os status</option>
          {ORDER_STATUSES.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-5 overflow-hidden rounded-2xl border border-black/5 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="hidden border-b border-black/5 text-[11px] uppercase tracking-widest text-muted-foreground sm:table-header-group">
            <tr>
              <th className="px-4 py-3 font-medium">Pedido</th>
              <th className="px-4 py-3 font-medium">Cliente</th>
              <th className="px-4 py-3 font-medium">Data</th>
              <th className="px-4 py-3 font-medium">Total</th>
              <th className="px-4 py-3 font-medium">Pagamento</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {loading && (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-sm text-muted-foreground">
                  Carregando pedidos...
                </td>
              </tr>
            )}
            {!loading && filtered.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-sm text-muted-foreground">
                  Nenhum pedido encontrado.
                </td>
              </tr>
            )}
            {filtered.map((order) => (
              <tr key={order.id}>
                <td className="px-4 py-3 font-medium">#{order.order_number}</td>
                <td className="px-4 py-3">
                  <p className="font-medium">{order.customer_name}</p>
                  <p className="text-[11px] text-muted-foreground">{order.customer_phone}</p>
                </td>
                <td className="px-4 py-3 text-xs text-muted-foreground">{formatDate(order.created_date)}</td>
                <td className="px-4 py-3 font-semibold">{brl(order.total_cents)}</td>
                <td className="px-4 py-3 text-xs">
                  {PAYMENT_LABELS[order.payment_method] || order.payment_method}
                  {order.payment_provider && order.payment_provider !== "na_entrega" && (
                    <span className="ml-1 text-[11px] text-muted-foreground">
                      · {order.payment_provider === "mercadopago" ? "Mercado Pago" : "Stripe"}
                    </span>
                  )}
                  <span className="ml-1 text-muted-foreground">({order.payment_status})</span>
                </td>
                <td className="px-4 py-3">
                  <span className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${statusTone(order.status)}`}>
                    {statusLabel(order.status)}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <Link
                    to="/pedidos/$orderId"
                    params={{ orderId: order.id }}
                    className="text-xs font-medium text-[#0F4C36] hover:underline"
                  >
                    Abrir
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}