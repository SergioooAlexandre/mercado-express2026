import { Loader2, Trash2, UserRound, XCircle } from "lucide-react";
import { brl } from "@/lib/format";

export default function SummaryPanel({
  items,
  total,
  discount,
  customer,
  lastSale,
  onFinish,
  onClear,
  onCancel,
  onCash,
  onCloseSession,
  busy,
  session,
}) {
  const count = items.reduce((sum, item) => sum + (item.quantity || 0), 0);

  return (
    <aside className="flex min-h-0 flex-col gap-3 overflow-y-auto pr-0.5">
      <div className="rounded-2xl border border-white/10 bg-[#0e2119] p-4">
        <p className="text-[10px] uppercase tracking-[0.2em] text-white/40">Resumo da venda</p>

        <div className="mt-3 space-y-1.5 text-sm">
          <div className="flex justify-between text-white/60">
            <span>Itens</span>
            <span className="tabular-nums text-white/90">
              {count.toLocaleString("pt-BR", { maximumFractionDigits: 3 })}
            </span>
          </div>
          <div className="flex justify-between text-white/60">
            <span>Subtotal</span>
            <span className="tabular-nums text-white/90">{brl(total + discount)}</span>
          </div>
          <div className="flex justify-between text-white/60">
            <span>Descontos</span>
            <span className="tabular-nums text-[#f0a081]">- {brl(discount)}</span>
          </div>
        </div>

        <div className="mt-3 rounded-xl bg-[#08150f] px-3 py-3">
          <p className="text-[10px] uppercase tracking-[0.2em] text-white/40">Total a pagar</p>
          <p className="font-heading text-4xl font-semibold leading-tight text-[#7fd6b0] tabular-nums">
            {brl(total)}
          </p>
        </div>

        <div className="mt-3 flex items-center gap-2 rounded-xl border border-white/10 px-3 py-2">
          <UserRound className="h-3.5 w-3.5 text-white/40" />
          <div className="min-w-0 flex-1 leading-tight">
            <p className="text-[10px] uppercase tracking-[0.14em] text-white/35">Cliente</p>
            <p className="truncate text-xs text-white/80">{customer?.name || "Consumidor final"}</p>
          </div>
          <kbd className="rounded border border-white/15 px-1.5 py-0.5 text-[10px] text-white/40">F3</kbd>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={onFinish}
          disabled={busy || items.length === 0 || !session}
          className="flex h-16 items-center justify-center gap-2 rounded-2xl bg-[#E65A28] font-heading text-base font-bold uppercase tracking-wide text-white shadow-lg shadow-[#E65A28]/20 transition hover:bg-[#d24f21] disabled:cursor-not-allowed disabled:opacity-40"
        >
          {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : null}
          Finalizar venda
          <kbd className="ml-1 rounded border border-white/30 px-1.5 py-0.5 text-[10px] font-normal">F8</kbd>
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onClear}
            disabled={busy || items.length === 0}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/10 py-2.5 text-xs font-semibold text-white/60 transition hover:bg-white/5 hover:text-white disabled:opacity-40"
          >
            <Trash2 className="h-3.5 w-3.5" /> Limpar
          </button>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy || items.length === 0}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/10 py-2.5 text-xs font-semibold text-white/60 transition hover:bg-rose-500/10 hover:text-rose-300 disabled:opacity-40"
          >
            <XCircle className="h-3.5 w-3.5" /> Cancelar
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onCash}
          disabled={busy || !session}
          className="rounded-xl border border-white/10 py-2.5 text-[11px] font-semibold text-white/60 transition hover:bg-white/5 hover:text-white disabled:opacity-40"
        >
          Retirada / reforço
        </button>
        <button
          type="button"
          onClick={onCloseSession}
          disabled={busy || !session}
          className="rounded-xl border border-white/10 py-2.5 text-[11px] font-semibold text-white/60 transition hover:bg-white/5 hover:text-white disabled:opacity-40"
        >
          Fechar caixa
        </button>
      </div>

      {lastSale && (
        <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-3">
          <p className="text-[10px] uppercase tracking-[0.16em] text-emerald-300/70">Última venda</p>
          <p className="mt-1 text-xs text-white/80">
            {lastSale.sale_number} · {lastSale.payment_summary}
          </p>
          <div className="mt-1 flex justify-between text-[11px] text-white/50">
            <span>Recebido {brl(lastSale.received_cents)}</span>
            <span>Troco {brl(lastSale.change_cents)}</span>
          </div>
        </div>
      )}

      <div className="mt-auto rounded-xl border border-white/10 px-3 py-2 text-[10px] leading-relaxed text-white/30">
        <p>F2 buscar · F4 pagamento · F8 finalizar · F9 remover item</p>
        <p>ESC fecha janelas ou sai da tela cheia</p>
      </div>
    </aside>
  );
}