import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { brl } from "@/lib/format";
import { inputToCents } from "@/lib/admin-api";

export default function DiscountDialog({ open, onOpenChange, item, onConfirm }) {
  const [mode, setMode] = useState("percent");
  const [value, setValue] = useState("");

  useEffect(() => {
    if (!open) return;
    setMode("percent");
    setValue("");
  }, [open, item]);

  if (!item) return null;

  const gross = Math.round(item.unit_price_cents * item.quantity);
  const typed = Number(String(value).replace(",", ".")) || 0;
  const discount =
    mode === "percent"
      ? Math.min(gross, Math.round((gross * Math.min(typed, 100)) / 100))
      : Math.min(gross, inputToCents(value));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-white/10 bg-[#0e2119] text-[#eaf3ef] sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="font-heading text-lg text-white">Aplicar desconto</DialogTitle>
        </DialogHeader>

        <div className="rounded-xl bg-[#08150f] px-3 py-2">
          <p className="text-sm font-medium text-white/90">{item.name}</p>
          <p className="text-[11px] text-white/40">
            {item.quantity} × {brl(item.unit_price_cents)} = {brl(gross)}
          </p>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          {[
            { value: "percent", label: "Percentual (%)" },
            { value: "fixed", label: "Valor (R$)" },
          ].map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => {
                setMode(option.value);
                setValue("");
              }}
              className={`rounded-xl border px-3 py-2.5 text-xs font-medium transition ${
                mode === option.value
                  ? "border-[#E65A28] bg-[#E65A28]/15 text-white"
                  : "border-white/10 text-white/60 hover:text-white"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>

        <label className="mt-3 block">
          <span className="mb-1 block text-xs text-white/50">
            {mode === "percent" ? "Desconto em %" : "Desconto em R$"}
          </span>
          <input
            value={value}
            onChange={(event) => setValue(event.target.value)}
            inputMode="decimal"
            autoFocus
            className="h-11 w-full rounded-xl border border-white/10 bg-[#08150f] px-3 text-lg text-white outline-none focus:border-[#E65A28]"
          />
        </label>

        <div className="mt-3 flex items-center justify-between rounded-xl bg-[#08150f] px-3 py-2 text-sm">
          <span className="text-white/50">Novo subtotal</span>
          <span className="font-heading text-lg font-semibold text-[#7fd6b0]">{brl(gross - discount)}</span>
        </div>

        <button
          type="button"
          onClick={() => onConfirm(discount)}
          className="mt-4 w-full rounded-xl bg-[#E65A28] py-3 text-sm font-semibold text-white transition hover:bg-[#d24f21]"
        >
          Aplicar desconto
        </button>
        <button
          type="button"
          onClick={() => onConfirm(0)}
          className="mt-2 w-full rounded-xl border border-white/10 py-2.5 text-xs font-semibold text-white/60 hover:text-white"
        >
          Remover desconto
        </button>
      </DialogContent>
    </Dialog>
  );
}