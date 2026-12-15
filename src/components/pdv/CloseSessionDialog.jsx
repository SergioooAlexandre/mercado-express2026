import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { brl } from "@/lib/format";
import { centsToInput, inputToCents } from "@/lib/admin-api";

export default function CloseSessionDialog({ open, onOpenChange, session, onConfirm, busy }) {
  const [counted, setCounted] = useState("");
  const [notes, setNotes] = useState("");

  const expected =
    (session?.opening_amount_cents || 0) +
    (session?.cash_total_cents || 0) +
    (session?.reinforcements_cents || 0) -
    (session?.withdrawals_cents || 0);

  useEffect(() => {
    if (!open) return;
    setCounted(centsToInput(expected));
    setNotes("");
  }, [open, expected]);

  const countedCents = inputToCents(counted);
  const difference = countedCents - expected;

  const rows = [
    { label: "Fundo inicial", value: session?.opening_amount_cents || 0 },
    { label: "Vendas em dinheiro", value: session?.cash_total_cents || 0 },
    { label: "Vendas em Pix", value: session?.pix_total_cents || 0 },
    { label: "Vendas em débito", value: session?.debit_total_cents || 0 },
    { label: "Vendas em crédito", value: session?.credit_total_cents || 0 },
    { label: "Reforços", value: session?.reinforcements_cents || 0 },
    { label: "Retiradas", value: -(session?.withdrawals_cents || 0) },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">Fechar caixa</DialogTitle>
        </DialogHeader>

        <div className="rounded-2xl border border-black/5 bg-cream p-3 text-sm">
          <p className="text-xs text-muted-foreground">Operador: {session?.operator_name}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {session?.sales_count || 0} vendas · {brl(session?.sales_total_cents || 0)} faturados
          </p>
          <ul className="mt-3 space-y-1">
            {rows.map((row) => (
              <li key={row.label} className="flex justify-between text-xs">
                <span className="text-muted-foreground">{row.label}</span>
                <span className="font-medium">{brl(row.value)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-2 flex justify-between border-t border-black/10 pt-2 text-sm font-semibold">
            <span>Saldo esperado</span>
            <span>{brl(expected)}</span>
          </div>
        </div>

        <label className="mt-4 block">
          <span className="mb-1 block text-xs font-medium text-muted-foreground">Dinheiro contado (R$)</span>
          <input
            value={counted}
            onChange={(event) => setCounted(event.target.value)}
            inputMode="decimal"
            className="h-11 w-full rounded-xl border border-black/10 px-3 text-sm outline-none focus:border-[#0F4C36]"
          />
        </label>
        <p
          className={`mt-2 rounded-xl px-3 py-2 text-xs ${
            difference === 0
              ? "bg-emerald-50 text-emerald-800"
              : difference > 0
                ? "bg-sky-50 text-sky-800"
                : "bg-rose-50 text-rose-800"
          }`}
        >
          {difference === 0
            ? "Caixa conferido, sem diferenças."
            : difference > 0
              ? `Sobra de ${brl(difference)} no caixa.`
              : `Falta ${brl(-difference)} no caixa.`}
        </p>

        <label className="mt-3 block">
          <span className="mb-1 block text-xs font-medium text-muted-foreground">Observações do fechamento</span>
          <textarea
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            rows={2}
            className="w-full rounded-xl border border-black/10 px-3 py-2 text-sm outline-none focus:border-[#0F4C36]"
          />
        </label>

        <button
          type="button"
          disabled={busy}
          onClick={() =>
            onConfirm({
              expected_amount_cents: expected,
              counted_amount_cents: countedCents,
              difference_cents: difference,
              notes,
            })
          }
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-[#0F4C36] py-3 text-sm font-semibold text-white disabled:opacity-50"
        >
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}
          {busy ? "Fechando..." : "Confirmar fechamento"}
        </button>
      </DialogContent>
    </Dialog>
  );
}