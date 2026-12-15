import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { base44Admin as base44 } from "@/lib/admin-db";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { brl, formatQty } from "@/lib/format";

const TYPES = [
  { value: "entrada", label: "Entrada de mercadoria" },
  { value: "saida", label: "Saída manual" },
  { value: "perda", label: "Perda ou avaria" },
  { value: "ajuste", label: "Corrigir quantidade" },
];

export default function StockAdjustDialog({ open, onOpenChange, product, operator, onSaved }) {
  const [type, setType] = useState("entrada");
  const [quantity, setQuantity] = useState("1");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setType("entrada");
    setQuantity("1");
    setNote("");
  }, [open, product]);

  if (!product) return null;

  const current = Number(product.stock) || 0;
  const value = Number(String(quantity).replace(",", ".")) || 0;
  const next =
    type === "entrada" ? current + value : type === "ajuste" ? value : Math.max(0, current - value);
  const delta = Math.round((next - current) * 1000) / 1000;

  const save = async () => {
    if (!(value >= 0) || (type !== "ajuste" && value <= 0)) {
      toast.error("Informe uma quantidade válida.");
      return;
    }
    setBusy(true);
    try {
      await base44.entities.Product.update(product.id, { stock: next });
      await base44.entities.StockMovement.create({
        product_id: product.id,
        product_name: product.name,
        type,
        origin: "manual",
        quantity: Math.abs(delta),
        previous_stock: current,
        new_stock: next,
        reference: "",
        note: note.trim() || TYPES.find((item) => item.value === type)?.label,
        operator,
      });
      toast.success("Estoque atualizado");
      onSaved();
    } catch (error) {
      toast.error(error.message || "Não foi possível atualizar o estoque.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-heading text-lg">Ajustar estoque</DialogTitle>
        </DialogHeader>

        <div className="rounded-xl bg-cream px-3 py-2">
          <p className="text-sm font-medium">{product.name}</p>
          <p className="text-xs text-muted-foreground">
            Estoque atual: {formatQty(current, product.unit)}
          </p>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          {TYPES.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setType(option.value)}
              className={`rounded-xl border px-3 py-2 text-xs font-medium transition ${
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
          <span className="mb-1 block text-xs font-medium text-muted-foreground">
            {type === "ajuste" ? "Nova quantidade" : "Quantidade"}
          </span>
          <input
            value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
            inputMode="decimal"
            className="h-11 w-full rounded-xl border border-black/10 px-3 text-sm outline-none focus:border-[#0F4C36]"
          />
        </label>

        <label className="mt-3 block">
          <span className="mb-1 block text-xs font-medium text-muted-foreground">Observação</span>
          <input
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Ex.: nota fiscal 1234"
            className="h-11 w-full rounded-xl border border-black/10 px-3 text-sm outline-none focus:border-[#0F4C36]"
          />
        </label>

        <div className="mt-3 flex items-center justify-between rounded-xl bg-[#0F4C36]/5 px-3 py-2 text-sm">
          <span className="text-muted-foreground">Novo estoque</span>
          <span className="font-heading text-lg font-semibold text-[#0F4C36]">
            {formatQty(next, product.unit)}
          </span>
        </div>
        <p className="mt-1 text-[11px] text-muted-foreground">
          Variação de {delta > 0 ? "+" : ""}
          {delta} · valor em estoque {brl(Math.round(next * (product.price_cents || 0)))}
        </p>

        <button
          type="button"
          onClick={save}
          disabled={busy}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-[#0F4C36] py-3 text-sm font-semibold text-white disabled:opacity-50"
        >
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}
          Confirmar ajuste
        </button>
      </DialogContent>
    </Dialog>
  );
}