import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { centsToInput, inputToCents } from "@/lib/admin-api";

export default function CashMovementDialog({ open, onOpenChange, onConfirm, busy }) {
  const [type, setType] = useState("retirada");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!open) return;
    setType("retirada");
    setAmount("");
    setNote("");
  }, [open]);

  const value = inputToCents(amount);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="font-heading text-lg">Movimentar dinheiro do caixa</DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-2">
          {[
            { value: "retirada", label: "Retirada" },
            { value: "reforco", label: "Reforço" },
          ].map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setType(option.value)}
              className={`rounded-xl border px-3 py-2.5 text-sm font-medium transition ${
                type === option.value
                  ? "border-[#0F4C36] bg-[#0F4C36]/5 text-[#0F4C36]"
                  : "border-black/10 text-muted-foreground"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
        <label className="mt-3 block">
          <span className="mb-1 block text-xs font-medium text-muted-foreground">Valor (R$)</span>
          <input
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            inputMode="decimal"
            placeholder={centsToInput(0)}
            className="h-11 w-full rounded-xl border border-black/10 px-3 text-sm outline-none focus:border-[#0F4C36]"
          />
        </label>
        <label className="mt-3 block">
          <span className="mb-1 block text-xs font-medium text-muted-foreground">Motivo</span>
          <input
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Ex.: sangria para o cofre"
            className="h-11 w-full rounded-xl border border-black/10 px-3 text-sm outline-none focus:border-[#0F4C36]"
          />
        </label>
        <button
          type="button"
          disabled={busy || value <= 0}
          onClick={() => onConfirm({ type, amount_cents: value, note })}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-[#0F4C36] py-3 text-sm font-semibold text-white disabled:opacity-50"
        >
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}
          Registrar
        </button>
      </DialogContent>
    </Dialog>
  );
}