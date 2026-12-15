import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Ban, Loader2, ReceiptText, Search } from "lucide-react";
import { toast } from "sonner";
import { base44Admin as base44 } from "@/lib/admin-db";
import ReceiptDialog from "@/components/pdv/ReceiptDialog";
import { pageItems } from "@/lib/admin-api";
import { brl, formatDate } from "@/lib/format";
import { cancelPosSale } from "@/lib/pdv";
import { useSettings } from "@/lib/queries";

export const Route = createFileRoute("/_admin/vendas")({
  head: () => ({ meta: [{ title: "Vendas do PDV — MERCADO EXPRESS" }] }),
  component: SalesPage,
});

function SalesPage() {
  const settings = useSettings();
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState("hoje");
  const [status, setStatus] = useState("");
  const [term, setTerm] = useState("");
  const [receipt, setReceipt] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = () => {
    setLoading(true);
    base44.entities.PosSale
      .list({ limit: 300, sort: "-created_date" })
      .then((result) => setSales(pageItems(result)))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const search = term.trim().toLowerCase();
    return sales.filter((sale) => {
      const time = new Date(sale.created_date).getTime();
      const matchesPeriod =
        period === "todos" ||
        (period === "hoje" ? time >= startOfDay : time >= startOfDay - 6 * 86400000);
      const matchesStatus = !status || sale.status === status;
      const matchesTerm =
        !search ||
        (sale.sale_number || "").toLowerCase().includes(search) ||
        (sale.operator_name || "").toLowerCase().includes(search);
      return matchesPeriod && matchesStatus && matchesTerm;
    });
  }, [sales, period, status, term]);

  const valid = filtered.filter((sale) => sale.status === "concluida");
  const total = valid.reduce((sum, sale) => sum + (sale.total_cents || 0), 0);
  const ticket = valid.length ? Math.round(total / valid.length) : 0;

  const openReceipt = async (sale) => {
    const items = pageItems(await base44.entities.PosSaleItem.filter({ sale_id: sale.id }));
    setReceipt({ sale, items });
  };

  const cancel = async (sale) => {
    if (sale.status === "cancelada") return;
    const reason = window.prompt(`Motivo do cancelamento da venda ${sale.sale_number}:`);
    if (reason === null) return;
    setBusy(true);
    try {
      await cancelPosSale({ sale_id: sale.id, reason });
      toast.success("Venda cancelada e estoque devolvido.");
      load();
    } catch (error) {
      toast.error(error.message || "Não foi possível cancelar.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-semibold tracking-tight">Vendas do PDV</h1>
          <p className="text-sm text-muted-foreground">Vendas presenciais registradas no caixa.</p>
        </div>
        <div className="flex gap-2">
          {[
            { value: "hoje", label: "Hoje" },
            { value: "semana", label: "7 dias" },
            { value: "todos", label: "Tudo" },
          ].map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setPeriod(option.value)}
              className={`rounded-full px-3.5 py-2 text-xs font-semibold transition ${
                period === option.value ? "bg-[#0F4C36] text-white" : "bg-white text-muted-foreground"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Vendas no período", value: valid.length },
          { label: "Faturamento", value: brl(total) },
          { label: "Ticket médio", value: brl(ticket) },
          { label: "Canceladas", value: filtered.filter((sale) => sale.status === "cancelada").length },
        ].map((card) => (
          <div key={card.label} className="rounded-2xl border border-black/5 bg-white p-4">
            <p className="text-[11px] uppercase tracking-widest text-muted-foreground">{card.label}</p>
            <p className="mt-1 font-heading text-lg font-semibold">{card.value}</p>
          </div>
        ))}
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            placeholder="Buscar por número da venda ou operador"
            className="h-10 w-full rounded-xl border border-black/10 bg-white pl-9 pr-3 text-sm outline-none focus:border-[#0F4C36]"
          />
        </div>
        <select
          value={status}
          onChange={(event) => setStatus(event.target.value)}
          className="h-10 rounded-xl border border-black/10 bg-white px-3 text-sm outline-none"
        >
          <option value="">Todos os status</option>
          <option value="concluida">Concluídas</option>
          <option value="cancelada">Canceladas</option>
        </select>
      </div>

      <div className="mt-4 overflow-hidden rounded-2xl border border-black/5 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="hidden border-b border-black/5 text-[11px] uppercase tracking-widest text-muted-foreground sm:table-header-group">
            <tr>
              <th className="px-4 py-3 font-medium">Venda</th>
              <th className="px-4 py-3 font-medium">Operador</th>
              <th className="px-4 py-3 font-medium">Data</th>
              <th className="px-4 py-3 font-medium">Pagamento</th>
              <th className="px-4 py-3 font-medium">Total</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {loading && (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-sm text-muted-foreground">
                  Carregando vendas...
                </td>
              </tr>
            )}
            {!loading && filtered.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-sm text-muted-foreground">
                  Nenhuma venda encontrada no período.
                </td>
              </tr>
            )}
            {filtered.map((sale) => (
              <tr key={sale.id}>
                <td className="px-4 py-3 font-medium">{sale.sale_number}</td>
                <td className="px-4 py-3 text-xs">{sale.operator_name}</td>
                <td className="px-4 py-3 text-xs text-muted-foreground">{formatDate(sale.created_date)}</td>
                <td className="px-4 py-3 text-xs">{sale.payment_summary}</td>
                <td className="px-4 py-3 font-semibold">{brl(sale.total_cents)}</td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${
                      sale.status === "cancelada"
                        ? "bg-rose-100 text-rose-700"
                        : "bg-emerald-50 text-emerald-700"
                    }`}
                  >
                    {sale.status === "cancelada" ? "Cancelada" : "Concluída"}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => openReceipt(sale)}
                      aria-label="Ver comprovante"
                      className="grid h-8 w-8 place-items-center rounded-lg border border-black/10 text-muted-foreground hover:text-[#0F4C36]"
                    >
                      <ReceiptText className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => cancel(sale)}
                      disabled={busy || sale.status === "cancelada"}
                      aria-label="Cancelar venda"
                      className="grid h-8 w-8 place-items-center rounded-lg border border-black/10 text-muted-foreground hover:text-rose-600 disabled:opacity-40"
                    >
                      {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Ban className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ReceiptDialog
        open={Boolean(receipt)}
        onOpenChange={(value) => !value && setReceipt(null)}
        sale={receipt?.sale}
        items={receipt?.items || []}
        settings={settings}
      />
    </div>
  );
}