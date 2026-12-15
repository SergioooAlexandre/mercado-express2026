import { useEffect, useMemo, useState } from "react";
import { Search, UserRound } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { listOrders } from "@/lib/admin-api";
import { brl, formatDate } from "@/lib/format";

export default function CustomerDialog({ open, onOpenChange, customer, onConfirm }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [term, setTerm] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");

  useEffect(() => {
    if (!open) return;
    setName(customer?.name || "");
    setPhone(customer?.phone || "");
    setTerm("");
    setLoading(true);
    listOrders(200)
      .then(setOrders)
      .catch(() => setOrders([]))
      .finally(() => setLoading(false));
  }, [open, customer]);

  const customers = useMemo(() => {
    const map = new Map();
    for (const order of orders) {
      const key = (order.customer_phone || order.customer_name || "").trim();
      if (!key) continue;
      const entry = map.get(key) || {
        name: order.customer_name,
        phone: order.customer_phone,
        orders: 0,
        total: 0,
        last: order.created_date,
      };
      entry.orders += 1;
      entry.total += order.total_cents || 0;
      if (new Date(order.created_date) > new Date(entry.last)) entry.last = order.created_date;
      map.set(key, entry);
    }
    return [...map.values()].sort((a, b) => b.total - a.total);
  }, [orders]);

  const filtered = useMemo(() => {
    const search = term.trim().toLowerCase();
    if (!search) return customers.slice(0, 8);
    return customers
      .filter(
        (item) =>
          (item.name || "").toLowerCase().includes(search) || (item.phone || "").includes(search),
      )
      .slice(0, 8);
  }, [customers, term]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto border-white/10 bg-[#0e2119] text-[#eaf3ef] sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-heading text-lg text-white">Identificar cliente</DialogTitle>
        </DialogHeader>

        <div className="grid gap-2 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-[11px] text-white/40">Nome</span>
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Nome do cliente"
              className="h-10 w-full rounded-xl border border-white/10 bg-[#08150f] px-3 text-sm text-white outline-none focus:border-[#E65A28]"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] text-white/40">Telefone</span>
            <input
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              placeholder="(11) 90000-0000"
              inputMode="tel"
              className="h-10 w-full rounded-xl border border-white/10 bg-[#08150f] px-3 text-sm text-white outline-none focus:border-[#E65A28]"
            />
          </label>
        </div>

        <div className="relative mt-3">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/30" />
          <input
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            placeholder="Buscar cliente que já comprou na loja"
            className="h-10 w-full rounded-xl border border-white/10 bg-[#08150f] pl-9 pr-3 text-sm text-white outline-none focus:border-[#E65A28]"
          />
        </div>

        <div className="mt-2 max-h-52 overflow-y-auto rounded-xl border border-white/10">
          {loading ? (
            <p className="px-3 py-6 text-center text-xs text-white/40">Buscando clientes...</p>
          ) : filtered.length === 0 ? (
            <p className="px-3 py-6 text-center text-xs text-white/40">Nenhum cliente encontrado.</p>
          ) : (
            <ul className="divide-y divide-white/5">
              {filtered.map((item) => (
                <li key={`${item.name}-${item.phone}`}>
                  <button
                    type="button"
                    onClick={() => {
                      setName(item.name || "");
                      setPhone(item.phone || "");
                    }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left transition hover:bg-white/5"
                  >
                    <UserRound className="h-4 w-4 shrink-0 text-white/30" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium text-white/90">{item.name}</p>
                      <p className="text-[10px] text-white/35">
                        {item.phone} · {item.orders} pedidos · {formatDate(item.last)}
                      </p>
                    </div>
                    <span className="text-[11px] font-semibold text-[#7fd6b0]">{brl(item.total)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={() => {
              onConfirm({ name: "", phone: "" });
            }}
            className="flex-1 rounded-xl border border-white/10 py-2.5 text-xs font-semibold text-white/60 hover:text-white"
          >
            Consumidor final
          </button>
          <button
            type="button"
            onClick={() => onConfirm({ name: name.trim(), phone: phone.trim() })}
            className="flex-1 rounded-xl bg-[#0F4C36] py-2.5 text-xs font-semibold text-white"
          >
            Vincular cliente
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}