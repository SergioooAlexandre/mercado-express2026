import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { listOrders } from "@/lib/admin-api";
import { brl, formatDate } from "@/lib/format";

export const Route = createFileRoute("/_admin/clientes")({
  head: () => ({ meta: [{ title: "Clientes — MERCADO EXPRESS" }] }),
  component: CustomersPage,
});

function CustomersPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    listOrders(300)
      .then(setOrders)
      .finally(() => setLoading(false));
  }, []);

  const customers = useMemo(() => {
    const map = new Map();
    orders.forEach((order) => {
      const key = order.customer_phone || order.customer_name;
      const current = map.get(key) || {
        name: order.customer_name,
        phone: order.customer_phone,
        email: order.customer_email,
        orders: 0,
        spent: 0,
        lastOrder: order.created_date,
      };
      current.orders += 1;
      if (order.status !== "cancelado") current.spent += order.total_cents || 0;
      if (new Date(order.created_date) > new Date(current.lastOrder)) {
        current.lastOrder = order.created_date;
        current.name = order.customer_name;
      }
      if (order.customer_email) current.email = order.customer_email;
      map.set(key, current);
    });
    return [...map.values()].sort((a, b) => b.spent - a.spent);
  }, [orders]);

  return (
    <div>
      <h1 className="font-heading text-2xl font-semibold tracking-tight">Clientes</h1>
      <p className="text-sm text-muted-foreground">{customers.length} clientes com pedidos</p>

      <div className="mt-5 overflow-hidden rounded-2xl border border-black/5 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="hidden border-b border-black/5 text-[11px] uppercase tracking-widest text-muted-foreground sm:table-header-group">
            <tr>
              <th className="px-4 py-3 font-medium">Cliente</th>
              <th className="px-4 py-3 font-medium">Telefone</th>
              <th className="px-4 py-3 font-medium">Pedidos</th>
              <th className="px-4 py-3 font-medium">Total gasto</th>
              <th className="px-4 py-3 font-medium">Último pedido</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {loading && (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-sm text-muted-foreground">
                  Carregando clientes...
                </td>
              </tr>
            )}
            {!loading && customers.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-sm text-muted-foreground">
                  Nenhum cliente ainda. Os clientes aparecem aqui após o primeiro pedido.
                </td>
              </tr>
            )}
            {customers.map((customer) => (
              <tr key={customer.phone}>
                <td className="px-4 py-3">
                  <p className="font-medium">{customer.name}</p>
                  {customer.email && <p className="text-[11px] text-muted-foreground">{customer.email}</p>}
                </td>
                <td className="px-4 py-3 text-xs">{customer.phone}</td>
                <td className="px-4 py-3">{customer.orders}</td>
                <td className="px-4 py-3 font-semibold">{brl(customer.spent)}</td>
                <td className="px-4 py-3 text-xs text-muted-foreground">{formatDate(customer.lastOrder)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}