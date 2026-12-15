import { useEffect, useState } from "react";
import { Loader2, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { base44Admin as base44 } from "@/lib/admin-db";
import { Image } from "@/components/ui/image";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { UNIT_OPTIONS } from "@/lib/format";
import { useCategories } from "@/lib/queries";
import { centsToInput, inputToCents } from "@/lib/admin-api";
import { slugify } from "@/lib/catalog-data";

const EMPTY = {
  name: "",
  barcode: "",
  category: "hortifruti",
  subcategory: "",
  unit: "un",
  price: "",
  promo: "",
  stock: "10",
  low_stock: "10",
  min_qty: "1",
  description: "",
  image_url: "",
  active: true,
  featured: false,
  best_seller: false,
  order: "0",
};

export default function ProductDialog({ open, onOpenChange, product, onSaved }) {
  const categories = useCategories();
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const uploadPhoto = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadPublicFile({ file });
      set("image_url", file_url);
      toast.success("Foto enviada");
    } catch (error) {
      toast.error(error.message || "Não foi possível enviar a foto.");
    } finally {
      setUploading(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    if (product) {
      setForm({
        name: product.name || "",
        barcode: product.barcode || "",
        category: product.category || "hortifruti",
        subcategory: product.subcategory || "",
        unit: product.unit || "un",
        price: centsToInput(product.price_cents),
        promo: product.promo_price_cents ? centsToInput(product.promo_price_cents) : "",
        stock: String(product.stock ?? 0),
        low_stock: String(product.low_stock_alert ?? 10),
        min_qty: String(product.min_qty ?? 1),
        description: product.description || "",
        image_url: product.image_url || "",
        active: product.active !== false,
        featured: Boolean(product.featured),
        best_seller: Boolean(product.best_seller),
        order: String(product.display_order ?? 0),
      });
    } else {
      setForm(EMPTY);
    }
  }, [open, product]);

  const set = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));

  const save = async (event) => {
    event.preventDefault();
    if (!form.name.trim() || !form.price) {
      toast.error("Informe o nome e o preço do produto.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        slug: slugify(form.name),
        barcode: form.barcode.trim(),
        low_stock_alert: Number(String(form.low_stock).replace(",", ".")) || 0,
        category: form.category,
        subcategory: form.subcategory.trim(),
        unit: form.unit,
        price_cents: inputToCents(form.price),
        promo_price_cents: form.promo ? inputToCents(form.promo) : null,
        stock: Number(String(form.stock).replace(",", ".")) || 0,
        min_qty: Number(String(form.min_qty).replace(",", ".")) || 1,
        step: form.unit === "kg" || form.unit === "l" ? 0.5 : 1,
        description: form.description.trim(),
        image_url: form.image_url.trim(),
        active: form.active,
        featured: form.featured,
        best_seller: form.best_seller,
        display_order: Number(form.order) || 0,
        is_promo: Boolean(form.promo),
      };
      if (product) await base44.entities.Product.update(product.id, payload);
      else await base44.entities.Product.create({ ...payload, image_key: "", demo: false });
      toast.success(product ? "Produto atualizado" : "Produto cadastrado");
      onSaved();
    } catch (error) {
      toast.error(error.message || "Não foi possível salvar o produto.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">
            {product ? "Editar produto" : "Novo produto"}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={save} className="space-y-4">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-muted-foreground">Nome</span>
            <input value={form.name} onChange={(event) => set("name", event.target.value)} className={field} />
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-muted-foreground">Categoria</span>
              <select value={form.category} onChange={(event) => set("category", event.target.value)} className={field}>
                {categories.map((category) => (
                  <option key={category.slug} value={category.slug}>
                    {category.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-muted-foreground">Subcategoria</span>
              <input
                value={form.subcategory}
                onChange={(event) => set("subcategory", event.target.value)}
                className={field}
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-muted-foreground">Código de barras</span>
              <input
                value={form.barcode}
                onChange={(event) => set("barcode", event.target.value)}
                className={field}
                placeholder="Ex.: 7891000100103"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-muted-foreground">Unidade</span>
              <select value={form.unit} onChange={(event) => set("unit", event.target.value)} className={field}>
                {UNIT_OPTIONS.map((unit) => (
                  <option key={unit.value} value={unit.value}>
                    {unit.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-muted-foreground">Estoque</span>
              <input value={form.stock} onChange={(event) => set("stock", event.target.value)} className={field} />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-muted-foreground">Preço (R$)</span>
              <input value={form.price} onChange={(event) => set("price", event.target.value)} className={field} />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-muted-foreground">Preço promocional (R$)</span>
              <input value={form.promo} onChange={(event) => set("promo", event.target.value)} className={field} />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-muted-foreground">Quantidade mínima</span>
              <input value={form.min_qty} onChange={(event) => set("min_qty", event.target.value)} className={field} />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-muted-foreground">Alerta de estoque baixo</span>
              <input
                value={form.low_stock}
                onChange={(event) => set("low_stock", event.target.value)}
                className={field}
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-muted-foreground">Ordem de exibição</span>
              <input value={form.order} onChange={(event) => set("order", event.target.value)} className={field} />
            </label>
            <div className="block sm:col-span-2">
              <span className="mb-1 block text-xs font-medium text-muted-foreground">Foto do produto</span>
              <div className="flex items-center gap-3">
                <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-black/5 bg-cream">
                  {form.image_url ? (
                    <Image
                      src={form.image_url}
                      alt={form.name}
                      fittingType="fill"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="grid h-full w-full place-items-center text-[10px] text-muted-foreground">
                      sem foto
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-2">
                  <input
                    value={form.image_url}
                    onChange={(event) => set("image_url", event.target.value)}
                    className={field}
                    placeholder="Cole a URL ou envie um arquivo"
                  />
                  <div className="flex flex-wrap gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-black/10 px-3 py-1.5 text-xs font-medium text-muted-foreground transition hover:text-[#0F4C36]">
                      {uploading ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Upload className="h-3.5 w-3.5" />
                      )}
                      {uploading ? "Enviando..." : "Enviar foto"}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={uploadPhoto}
                        className="hidden"
                        disabled={uploading}
                      />
                    </label>
                    {form.image_url && (
                      <button
                        type="button"
                        onClick={() => set("image_url", "")}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-black/10 px-3 py-1.5 text-xs font-medium text-muted-foreground transition hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Remover foto
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <label className="block">
            <span className="mb-1 block text-xs font-medium text-muted-foreground">Descrição</span>
            <textarea
              value={form.description}
              onChange={(event) => set("description", event.target.value)}
              rows={3}
              className={field}
            />
          </label>

          <div className="flex flex-wrap gap-4 text-sm">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={form.active} onChange={(event) => set("active", event.target.checked)} className="h-4 w-4 accent-[#0F4C36]" />
              Ativo na loja
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={form.featured} onChange={(event) => set("featured", event.target.checked)} className="h-4 w-4 accent-[#0F4C36]" />
              Destaque
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={form.best_seller} onChange={(event) => set("best_seller", event.target.checked)} className="h-4 w-4 accent-[#0F4C36]" />
              Mais vendido
            </label>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-[#0F4C36] py-3 text-sm font-semibold text-white disabled:opacity-60"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {saving ? "Salvando..." : "Salvar produto"}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const field =
  "h-10 w-full rounded-xl border border-black/10 bg-white px-3 text-sm outline-none focus:border-[#0F4C36]";