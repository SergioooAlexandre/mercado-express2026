import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { centsToInput, inputToCents } from "@/lib/admin-api";

export default function OpenSessionDialog({ open, onOpenChange, operator, onConfirm, busy }) {
  const [name, setName] = useState(operator || "");
  const [amount, setAmount] = useState("0,00");

  useEffect(() => {
    if (!open) return;
    setName(operator || "");
    setAmount("0,00");
  }, [open, operator]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">Abrir caixa</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-muted-foreground">Operador</span>
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Nome de quem está no caixa"
              className="h-11 w-full rounded-xl border border-black/10 px-3 text-sm outline-none focus:border-[#0F4C36]"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-muted-foreground">Valor inicial em dinheiro (R$)</span>
            <input
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              inputMode="decimal"
              className="h-11 w-full rounded-xl border border-black/10 px-3 text-sm outline-none focus:border-[#0F4C36]"
            />
            <span className="mt-1 block text-[11px] text-muted-foreground">
              {centsToInput(inputToCents(amount))} em fundo de troco.
            </span>
          </label>
        </div>
        <button
          type="button"
          disabled={busy || !name.trim()}
          onClick={() => onConfirm({ operator_name: name.trim(), opening_amount_cents: inputToCents(amount) })}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-[#0F4C36] py-3 text-sm font-semibold text-white disabled:opacity-50"
        >
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}
          {busy ? "Abrindo..." : "Abrir caixa"}
        </button>
      </DialogContent>
    </Dialog>
  );
}