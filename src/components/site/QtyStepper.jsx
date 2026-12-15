import { Minus, Plus } from "lucide-react";
import { formatQty, stepOf } from "@/lib/format";

export default function QtyStepper({ product, value, onChange, size = "md" }) {
  const step = stepOf(product);
  const min = product?.min_qty || step;
  const max = typeof product?.stock === "number" ? product.stock : 999;
  const dims = size === "sm" ? "h-9 w-9" : "h-11 w-11";

  const change = (delta) => {
    const next = Math.round((Number(value) + delta) * 1000) / 1000;
    if (next < min - 0.0001 || next > max + 0.0001) return;
    onChange(next);
  };

  return (
    <div className="inline-flex items-center rounded-full border border-black/10 bg-white">
      <button
        type="button"
        onClick={() => change(-step)}
        disabled={Number(value) <= min}
        aria-label={`Diminuir quantidade de ${product?.name || "produto"}`}
        className={`${dims} grid place-items-center rounded-full text-brand transition disabled:opacity-30`}
      >
        <Minus className="h-4 w-4" />
      </button>
      <span className="min-w-[3.5rem] text-center text-sm font-medium tabular-nums">
        {formatQty(value, product?.unit)}
      </span>
      <button
        type="button"
        onClick={() => change(step)}
        disabled={Number(value) >= max}
        aria-label={`Aumentar quantidade de ${product?.name || "produto"}`}
        className={`${dims} grid place-items-center rounded-full text-brand transition disabled:opacity-30`}
      >
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );
}