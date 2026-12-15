import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { base44Admin as base44 } from "@/lib/admin-db";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { inputToCents } from "@/lib/admin-api";
import { slugify } from "@/lib/catalog-data";

const EXAMPLE = "Banana prata;hortifruti;Frutas;kg;8,99;120\nPão francês;padaria;Pães;kg;16,90;60";

export default function ImportDialog({ open, onOpenChange, onImported }) {
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);

  const run = async () => {
    const rows = text
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => line.split(";").map((part) => part.trim()))
      .filter((parts) => parts[0] && parts[4]);

    if (rows.length === 0) {
      toast.error("Cole ao menos uma linha no formato indicado.");
      return;
    }

    setSaving(true);
    try {
      await base44.entities.Product.bulkCreate(
        rows.map(([name, category, subcategory, unit, price, stock]) => ({
          name,
          slug: slugify(name),
          category: category || "mercearia",
          subcategory: subcategory || "",
          unit: ["un", "kg", "g", "l", "ml", "pacote"].includes(unit) ? unit : "un",
          price_cents: inputToCents(price),
          stock: Number(String(stock || "0").replace(",", ".")) || 0,
          min_qty: unit === "kg" || unit === "l" ? 0.5 : 1,
          step: unit === "kg" || unit === "l" ? 0.5 : 1,
          active: true,
          is_promo: false,
          featured: false,
          best_seller: false,
          demo: false,
          image_url: "",
          image_key: "",
          description: "",
        })),
      );
      toast.success(`${rows.length} produtos importados`);
      setText("");
      onImported();
    } catch (error) {
      toast.error(error.message || "Não foi possível importar os produtos.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">Importar produtos em lote</DialogTitle>
          <DialogDescription>
            Uma linha por produto, separada por ponto e vírgula: nome; categoria; subcategoria; unidade; preço; estoque.
          </DialogDescription>
        </DialogHeader>

        <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={10}
          placeholder={EXAMPLE}
          className="w-full rounded-xl border border-black/10 bg-white p-3 font-mono text-xs outline-none focus:border-[#0F4C36]"
        />

        <button
          type="button"
          onClick={run}
          disabled={saving}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-[#0F4C36] py-3 text-sm font-semibold text-white disabled:opacity-60"
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          {saving ? "Importando..." : "Importar produtos"}
        </button>
      </DialogContent>
    </Dialog>
  );
}