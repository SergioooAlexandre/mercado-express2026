import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AlertTriangle, Loader2, Search, SlidersHorizontal } from "lucide-react";
import { base44Admin as base44 } from "@/lib/admin-db";
import ProductPhoto from "@/components/site/ProductPhoto";
import StockAdjustDialog from "@/components/admin/StockAdjustDialog";
import { listAllProducts, pageItems } from "@/lib/admin-api";
import { brl, formatDate, formatQty } from "@/lib/format";

export const Route = createFileRoute("/_admin/estoque")({
  head: () => ({ meta: [{ title: "Estoque — MERCADO EXPRESS" }] }),
  component: StockPage,
});

const TYPE_LABEL = {
  entrada: "Entrada",
  saida: "Saída",
  ajuste: "Ajuste",
  venda: "Venda",
  cancelamento: "Cancelamento",
  devolucao: "Devolução",
  perda: "Perda",
};

const TYPE_TONE = {
  entrada: "bg-emerald-50 text-emerald-700",
  saida: "bg-amber-50 text-amber-800",
  ajuste: "bg-slate-100 text-slate-700",
  venda: "bg-sky-50 text-sky-700",
  cancelamento: "bg-violet-50 text-violet-700",
  devolucao: "bg-violet-50 text-violet-700",
  perda: "bg-rose-50 text-rose-700",
};

function StockPage() {
  const [products, setProducts] = useState([]);
  const [movements, setMovements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("todos");
  const [term, setTerm] = useState("");
  const [adjusting, setAdjusting] = useState(null);

  const load = () => {
    setLoading(true);
    Promise.all([
      listAllProducts(),
      base44.entities.StockMovement.list({ limit: 80, sort: "-created_date" }),
    ])
      .then(([productList, movementList]) => {
        setProducts(productList);
        setMovements(pageItems(movementList));
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const lowStock = (product) => Number(product.stock) > 0 && Number(product.stock) <= (product.low_stock_alert || 10);
  const outOfStock = (product) => Number(product.stock) <= 0;

  const filtered = useMemo(() => {
    const search = term.trim().toLowerCase();
    return products.filter((product) => {
      const matchesTab =
        tab === "todos" ||
        (tab === "baixo" ? lowStock(product) : outOfStock(product));
      const matchesTerm = !search || product.name.toLowerCase().includes(search);
      return matchesTab && matchesTerm;
    });
  }, [products, tab, term]);

  const stats = useMemo(() => {
    const stockValue = products.reduce(
      (sum, product) => sum + Math.max(0, Number(product.stock) || 0) * (product.price_cents || 0),
      0,
    );
    return {
      total: products.length,
      low: products.filter(lowStock).length,
      out: products.filter(outOfStock).length,
      stockValue: Math.round(stockValue),
    };
  }, [products]);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-semibold tracking-tight">Estoque</h1>
          <p className="text-sm text-muted-foreground">
            O mesmo estoque do catálogo online e do PDV.
          </p>
        </div>
        <div className="flex gap-2">
          {[
            { value: "todos", label: `Todos (${stats.total})` },
            { value: "baixo", label: `Estoque baixo (${stats.low})` },
            { value: "esgotado", label: `Esgotados (${stats.out})` },
          ].map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setTab(option.value)}
              className={`rounded-full px-3.5 py-2 text-xs font-semibold transition ${
                tab === option.value ? "bg-[#0F4C36] text-white" : "bg-white text-muted-foreground"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Produtos cadastrados", value: stats.total },
          { label: "Estoque baixo", value: stats.low },
          { label: "Esgotados", value: stats.out },
          { label: "Valor em estoque", value: brl(stats.stockValue) },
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
            placeholder="Buscar produto"
            className="h-10 w-full rounded-xl border border-black/10 bg-white pl-9 pr-3 text-sm outline-none focus:border-[#0F4C36]"
          />
        </div>
      </div>

      <div className="mt-4 overflow-hidden rounded-2xl border border-black/5 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="hidden border-b border-black/5 text-[11px] uppercase tracking-widest text-muted-foreground sm:table-header-group">
            <tr>
              <th className="px-4 py-3 font-medium">Produto</th>
              <th className="px-4 py-3 font-medium">Estoque</th>
              <th className="px-4 py-3 font-medium">Alerta mínimo</th>
              <th className="px-4 py-3 font-medium">Situação</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {loading && (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-sm text-muted-foreground">
                  Carregando estoque...
                </td>
              </tr>
            )}
            {!loading && filtered.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-sm text-muted-foreground">
                  Nenhum produto nesta situação.
                </td>
              </tr>
            )}
            {filtered.map((product) => (
              <tr key={product.id}>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-black/5 bg-cream">
                      <ProductPhoto product={product} className="h-full w-full object-contain p-1" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-medium">{product.name}</p>
                      <p className="text-[11px] text-muted-foreground">{product.category}</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 font-medium">{formatQty(product.stock, product.unit)}</td>
                <td className="px-4 py-3 text-xs text-muted-foreground">
                  {formatQty(product.low_stock_alert ?? 10, product.unit)}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium ${
                      outOfStock(product)
                        ? "bg-rose-100 text-rose-700"
                        : lowStock(product)
                          ? "bg-amber-100 text-amber-800"
                          : "bg-emerald-50 text-emerald-700"
                    }`}
                  >
                    {lowStock(product) && <AlertTriangle className="h-3 w-3" />}
                    {outOfStock(product) ? "Esgotado" : lowStock(product) ? "Estoque baixo" : "Disponível"}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => setAdjusting(product)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-black/10 px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:text-[#0F4C36]"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" /> Ajustar
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-6 rounded-2xl border border-black/5 bg-white">
        <div className="border-b border-black/5 px-4 py-3">
          <h2 className="font-heading text-base font-semibold">Histórico de movimentações</h2>
          <p className="text-xs text-muted-foreground">Cada entrada, saída, venda e cancelamento fica registrado.</p>
        </div>
        {movements.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">Nenhuma movimentação registrada ainda.</p>
        ) : (
          <ul className="divide-y divide-black/5">
            {movements.map((movement) => (
              <li key={movement.id} className="flex flex-wrap items-center gap-2 px-4 py-2.5 text-sm">
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${TYPE_TONE[movement.type] || "bg-muted"}`}>
                  {TYPE_LABEL[movement.type] || movement.type}
                </span>
                <span className="min-w-0 flex-1 truncate">{movement.product_name}</span>
                <span className="text-xs text-muted-foreground">
                  {movement.previous_stock} → {movement.new_stock}
                </span>
                <span className="w-16 text-right text-xs font-medium">
                  {Number(movement.new_stock) >= Number(movement.previous_stock) ? "+" : "-"}
                  {movement.quantity}
                </span>
                <span className="w-36 text-right text-[11px] text-muted-foreground">
                  {formatDate(movement.created_date)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <StockAdjustDialog
        open={Boolean(adjusting)}
        onOpenChange={(value) => !value && setAdjusting(null)}
        product={adjusting}
        operator="Administrador"
        onSaved={() => {
          setAdjusting(null);
          load();
        }}
      />

      {loading && (
        <p className="mt-3 flex items-center justify-center gap-2 text-xs text-muted-foreground">
          <Loader2 className="h-3 w-3 animate-spin" /> sincronizando
        </p>
      )}
    </div>
  );
}