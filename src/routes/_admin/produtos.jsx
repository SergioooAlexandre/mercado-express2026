import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Copy, Pencil, Plus, Search, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { base44Admin as base44 } from "@/lib/admin-db";
import ProductPhoto from "@/components/site/ProductPhoto";
import ProductDialog from "@/components/admin/ProductDialog";
import ImportDialog from "@/components/admin/ImportDialog";
import { listAllProducts } from "@/lib/admin-api";
import { brl } from "@/lib/format";
import { useCategories } from "@/lib/queries";

export const Route = createFileRoute("/_admin/produtos")({
  head: () => ({ meta: [{ title: "Produtos — MERCADO EXPRESS" }] }),
  component: ProductsPage,
});

function ProductsPage() {
  const categories = useCategories();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [term, setTerm] = useState("");
  const [category, setCategory] = useState("");
  const [editing, setEditing] = useState(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  const load = () => {
    setLoading(true);
    listAllProducts()
      .then(setProducts)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    const search = term.trim().toLowerCase();
    return products.filter((product) => {
      const matchesTerm = !search || product.name.toLowerCase().includes(search);
      const matchesCategory = !category || product.category === category;
      return matchesTerm && matchesCategory;
    });
  }, [products, term, category]);

  const toggleActive = async (product) => {
    await base44.entities.Product.update(product.id, { active: !product.active });
    setProducts((prev) =>
      prev.map((item) => (item.id === product.id ? { ...item, active: !item.active } : item)),
    );
  };

  const remove = async (product) => {
    if (!window.confirm(`Excluir "${product.name}" do catálogo?`)) return;
    await base44.entities.Product.delete(product.id);
    setProducts((prev) => prev.filter((item) => item.id !== product.id));
    toast.success("Produto excluído");
  };

  const duplicate = async (product) => {
    const rest = { ...product };
    delete rest.id;
    delete rest.created_date;
    delete rest.updated_date;
    delete rest.created_by_id;
    await base44.entities.Product.create({
      ...rest,
      name: `${product.name} (cópia)`,
      slug: `${product.slug || "produto"}-copia-${Math.random().toString(36).slice(2, 6)}`,
    });
    toast.success("Produto duplicado");
    load();
  };

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-semibold tracking-tight">Produtos</h1>
          <p className="text-sm text-muted-foreground">
            {products.length} produtos cadastrados · {filtered.length} exibidos
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white px-4 py-2 text-xs font-semibold"
          >
            <Upload className="h-3.5 w-3.5" /> Importar em lote
          </button>
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setDialogOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#0F4C36] px-4 py-2 text-xs font-semibold text-white"
          >
            <Plus className="h-3.5 w-3.5" /> Novo produto
          </button>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            placeholder="Buscar produto"
            className="h-10 w-full rounded-xl border border-black/10 bg-white pl-9 pr-3 text-sm outline-none focus:border-[#0F4C36]"
          />
        </div>
        <select
          value={category}
          onChange={(event) => setCategory(event.target.value)}
          className="h-10 rounded-xl border border-black/10 bg-white px-3 text-sm outline-none"
        >
          <option value="">Todas as categorias</option>
          {categories.map((item) => (
            <option key={item.slug} value={item.slug}>
              {item.name}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-5 overflow-hidden rounded-2xl border border-black/5 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="hidden border-b border-black/5 text-[11px] uppercase tracking-widest text-muted-foreground sm:table-header-group">
            <tr>
              <th className="px-4 py-3 font-medium">Produto</th>
              <th className="px-4 py-3 font-medium">Preço</th>
              <th className="px-4 py-3 font-medium">Estoque</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {loading && (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-sm text-muted-foreground">
                  Carregando produtos...
                </td>
              </tr>
            )}
            {!loading && filtered.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-sm text-muted-foreground">
                  Nenhum produto encontrado.
                </td>
              </tr>
            )}
            {filtered.map((product) => (
              <tr key={product.id} className="align-middle">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-black/5 bg-cream">
                      <ProductPhoto product={product} className="h-full w-full object-contain p-1" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-medium">{product.name}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {product.subcategory || product.category} · {product.unit}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <p className="font-medium">{brl(product.promo_price_cents ?? product.price_cents)}</p>
                  {product.promo_price_cents && (
                    <p className="text-[11px] text-muted-foreground line-through">{brl(product.price_cents)}</p>
                  )}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                      product.stock <= 0
                        ? "bg-rose-100 text-rose-700"
                        : product.stock < 15
                          ? "bg-amber-100 text-amber-800"
                          : "bg-emerald-50 text-emerald-700"
                    }`}
                  >
                    {product.stock} {product.unit}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => toggleActive(product)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${
                      product.active ? "bg-emerald-100 text-emerald-800" : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {product.active ? "Ativo" : "Inativo"}
                  </button>
                </td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(product);
                        setDialogOpen(true);
                      }}
                      aria-label={`Editar ${product.name}`}
                      className="grid h-8 w-8 place-items-center rounded-lg border border-black/10 text-muted-foreground hover:text-[#0F4C36]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => duplicate(product)}
                      aria-label={`Duplicar ${product.name}`}
                      className="grid h-8 w-8 place-items-center rounded-lg border border-black/10 text-muted-foreground hover:text-[#0F4C36]"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(product)}
                      aria-label={`Excluir ${product.name}`}
                      className="grid h-8 w-8 place-items-center rounded-lg border border-black/10 text-muted-foreground hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ProductDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        product={editing}
        onSaved={() => {
          setDialogOpen(false);
          load();
        }}
      />
      <ImportDialog open={importOpen} onOpenChange={setImportOpen} onImported={load} />
    </div>
  );
}