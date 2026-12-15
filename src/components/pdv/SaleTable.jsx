import { Minus, Plus, ShoppingBasket, Trash2 } from "lucide-react";
import { brl, isFractional } from "@/lib/format";
import { lineTotal } from "@/lib/pdv";

export default function SaleTable({ items, selectedId, onSelect, onStep, onRemove, onEditQty }) {
  return (
    <section className="flex min-h-0 flex-col rounded-2xl border border-white/10 bg-[#0e2119]">
      <div className="flex items-center justify-between border-b border-white/10 px-3 py-2.5">
        <h2 className="flex items-center gap-2 font-heading text-sm font-semibold">
          <ShoppingBasket className="h-4 w-4 text-[#E65A28]" /> Itens da venda
        </h2>
        <span className="rounded-full bg-white/5 px-2.5 py-1 text-[11px] text-white/50">
          {items.length} {items.length === 1 ? "item" : "itens"}
        </span>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {items.length === 0 ? (
          <div className="grid h-full place-items-center px-6 py-14 text-center">
            <div>
              <ShoppingBasket className="mx-auto h-8 w-8 text-white/15" />
              <p className="mt-3 text-sm text-white/50">Nenhum produto na venda.</p>
              <p className="mt-1 text-xs text-white/25">
                Passe o código de barras, busque pelo nome ou toque em um produto.
              </p>
            </div>
          </div>
        ) : (
          <ul className="divide-y divide-white/5">
            {items.map((item) => {
              const selected = item.product_id === selectedId;
              return (
                <li
                  key={item.product_id}
                  onClick={() => onSelect(item.product_id)}
                  className={`cursor-pointer px-3 py-2.5 transition ${
                    selected ? "bg-[#E65A28]/10" : "hover:bg-white/5"
                  }`}
                >
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-white/90">{item.name}</p>
                      <p className="truncate text-[10px] text-white/35">
                        {item.barcode ? `Cod. ${item.barcode}` : "sem código"} ·{" "}
                        {brl(item.unit_price_cents)} / {item.unit}
                        {isFractional(item.unit) ? " · venda por peso" : ""}
                      </p>
                    </div>
                    <p className="font-heading text-sm font-semibold text-[#7fd6b0]">{brl(lineTotal(item))}</p>
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        onRemove(item.product_id);
                      }}
                      aria-label={`Remover ${item.name}`}
                      className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-white/40 transition hover:bg-rose-500/15 hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="mt-1.5 flex items-center gap-2" onClick={(event) => event.stopPropagation()}>
                    <div className="flex items-center rounded-lg border border-white/10 bg-[#08150f]">
                      <button
                        type="button"
                        onClick={() => onStep(item, -1)}
                        aria-label={`Diminuir ${item.name}`}
                        className="grid h-8 w-8 place-items-center text-white/60 transition hover:text-white"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <input
                        value={item.quantity}
                        onChange={(event) => onEditQty(item, event.target.value)}
                        inputMode="decimal"
                        aria-label={`Quantidade de ${item.name}`}
                        className="h-8 w-14 border-x border-white/10 bg-transparent text-center text-xs text-white outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => onStep(item, 1)}
                        aria-label={`Aumentar ${item.name}`}
                        className="grid h-8 w-8 place-items-center text-white/60 transition hover:text-white"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <span className="text-[10px] text-white/30">
                      estoque {item.stock} {item.unit}
                    </span>
                    {item.discount_cents > 0 && (
                      <span className="rounded-full bg-[#E65A28]/15 px-2 py-0.5 text-[10px] font-semibold text-[#f0a081]">
                        - {brl(item.discount_cents)}
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <p className="border-t border-white/10 px-3 py-2 text-[10px] text-white/30">
        F9 remove o item selecionado · F6 aplica desconto
      </p>
    </section>
  );
}