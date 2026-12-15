import { useEffect, useMemo, useState } from "react";
import { Plus, Search } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { brl, formatQty, isFractional } from "@/lib/format";

export default function ManualProductDialog({ open, onOpenChange, products, onAdd }) {
  const [term, setTerm] = useState("");
  const [selected, setSelected] = useState(null);
  const [qty, setQty] = useState("1");

  useEffect(() => {
    if (!open) return;
    setTerm("");
    setSelected(null);
    setQty("1");
  }, [open]);

  const list = useMemo(() => {
    const search = term.trim().toLowerCase();
    if (!search) return products.slice(0, 6);
    return products
      .filter(
        (product) =>
          product.name.toLowerCase().includes(search) || (product.barcode || "").includes(search),
      )
      .slice(0, 6);
  }, [products, term]);

  const quantity = Number(String(qty).replace(",", ".")) || 0;
  const unit = selected?.unit || "un";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-white/10 bg-[#0e2119] text-[#eaf3ef] sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-heading text-lg text-white">Adicionar produto manualmente</DialogTitle>
        </DialogHeader>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/30" />
          <input
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            placeholder="Nome ou código do produto"
            autoFocus
            className="h-11 w-full rounded-xl border border-white/10 bg-[#08150f] pl-9 pr-3 text-sm text-white outline-none focus:border-[#E65A28]"
          />
        </div>

        <ul className="mt-2 max-h-56 divide-y divide-white/5 overflow-y-auto rounded-xl border border-white/10">
          {list.length === 0 ? (
            <li className="px-3 py-6 text-center text-xs text-white/40">Nenhum produto encontrado.</li>
          ) : (
            list.map((product) => (
              <li key={product.id}>
                <button
                  type="button"
                  onClick={() => {
                    setSelected(product);
                    setQty(isFractional(product.unit) ? "0,5" : "1");
                  }}
                  className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left transition hover:bg-white/5 ${
                    selected?.id === product.id ? "bg-[#E65A28]/10" : ""
                  }`}
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-white/90">{product.name}</p>
                    <p className="text-[10px] text-white/35">
                      {formatQty(product.stock, product.unit)} em estoque
                    </p>
                  </div>
                  <span className="text-[11px] font-semibold text-[#7fd6b0]">
                    {brl(product.promo_price_cents ?? product.price_cents)}
                  </span>
                </button>
              </li>
            ))
          )}
        </ul>

        {selected && (
          <div className="mt-3 rounded-xl border border-white/10 p-3">
            <p className="text-xs text-white/60">
              {selected.name} · {brl(selected.promo_price_cents ?? selected.price_cents)} / {unit}
            </p>
            <div className="mt-2 flex items-center gap-2">
              <input
                value={qty}
                onChange={(event) => setQty(event.target.value)}
                inputMode="decimal"
                aria-label="Quantidade"
                className="h-10 w-24 rounded-xl border border-white/10 bg-[#08150f] px-3 text-center text-sm text-white outline-none focus:border-[#E65A28]"
              />
              <span className="text-[11px] text-white/40">{isFractional(unit) ? "aceita fração" : "unidade"}</span>
              <button
                type="button"
                disabled={!(quantity > 0) || quantity > Number(selected.stock || 0)}
                onClick={() => onAdd(selected, quantity)}
                className="ml-auto inline-flex items-center gap-1.5 rounded-xl bg-[#0F4C36] px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" /> Adicionar
              </button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}