import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { base44Admin as base44 } from "@/lib/admin-db";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CategoryIcon } from "@/components/site/CategoryIcon";
import { CATEGORY_SEED } from "@/lib/categories";
import { pageItems } from "@/lib/admin-api";
import { slugify } from "@/lib/catalog-data";

const ICON_OPTIONS = CATEGORY_SEED.map((category) => category.icon);

const EMPTY = { name: "", icon: "shopping-basket", description: "", order: "0", active: true };

export const Route = createFileRoute("/_admin/categorias")({
  head: () => ({ meta: [{ title: "Categorias — MERCADO EXPRESS" }] }),
  component: CategoriesPage,
});

function CategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [transferTo, setTransferTo] = useState("");

  const load = () => {
    setLoading(true);
    base44.entities.Category
      .list({ limit: 60, sort: "order" })
      .then((result) => setCategories(pageItems(result)))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const seed = async () => {
    setSaving(true);
    try {
      await base44.entities.Category.bulkCreate(
        CATEGORY_SEED.map((category) => ({ ...category, active: true, description: "" })),
      );
      toast.success("Categorias padrão criadas");
      load();
    } catch (error) {
      toast.error(error.message || "Não foi possível criar as categorias.");
    } finally {
      setSaving(false);
    }
  };

  const openNew = () => {
    setEditing(null);
    setForm({ ...EMPTY, order: String(categories.length + 1) });
    setDialogOpen(true);
  };

  const openEdit = (category) => {
    setEditing(category);
    setForm({
      name: category.name || "",
      icon: category.icon || "shopping-basket",
      description: category.description || "",
      order: String(category.order ?? 0),
      active: category.active !== false,
    });
    setDialogOpen(true);
  };

  const save = async (event) => {
    event.preventDefault();
    if (!form.name.trim()) {
      toast.error("Informe o nome da categoria.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        icon: form.icon,
        description: form.description.trim(),
        order: Number(form.order) || 0,
        active: form.active,
      };
      if (editing) {
        await base44.entities.Category.update(editing.id, payload);
      } else {
        await base44.entities.Category.create({ ...payload, slug: slugify(form.name) });
      }
      toast.success(editing ? "Categoria atualizada" : "Categoria criada");
      setDialogOpen(false);
      load();
    } catch (error) {
      toast.error(error.message || "Não foi possível salvar.");
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (category) => {
    await base44.entities.Category.update(category.id, { active: category.active === false });
    load();
  };

  const askDelete = async (category) => {
    const count = await base44.entities.Product.count({ category: category.slug });
    setDeleting({ category, count });
    setTransferTo("");
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setSaving(true);
    try {
      if (deleting.count > 0) {
        if (!transferTo) {
          toast.error("Escolha a categoria que vai receber os produtos.");
          setSaving(false);
          return;
        }
        await base44.entities.Product.updateMany(
          { category: deleting.category.slug },
          { $set: { category: transferTo } },
        );
      }
      await base44.entities.Category.delete(deleting.category.id);
      toast.success("Categoria excluída");
      setDeleting(null);
      load();
    } catch (error) {
      toast.error(error.message || "Não foi possível excluir.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-semibold tracking-tight">Categorias</h1>
          <p className="text-sm text-muted-foreground">
            As categorias aparecem no menu e nos filtros do catálogo.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#0F4C36] px-4 py-2 text-xs font-semibold text-white"
        >
          <Plus className="h-3.5 w-3.5" /> Nova categoria
        </button>
      </div>

      {loading ? (
        <p className="mt-8 flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Carregando categorias...
        </p>
      ) : categories.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-black/5 bg-white p-8 text-center">
          <p className="text-sm text-muted-foreground">
            A loja está usando as categorias padrão do catálogo. Crie as categorias no banco para poder editá-las.
          </p>
          <button
            type="button"
            onClick={seed}
            disabled={saving}
            className="mt-4 rounded-full bg-[#0F4C36] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
          >
            Criar as {CATEGORY_SEED.length} categorias padrão
          </button>
        </div>
      ) : (
        <div className="mt-5 overflow-hidden rounded-2xl border border-black/5 bg-white">
          <ul className="divide-y divide-black/5">
            {categories.map((category) => (
              <li key={category.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-cream text-[#0F4C36]">
                  <CategoryIcon name={category.icon} className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{category.name}</p>
                  <p className="text-[11px] text-muted-foreground">
                    /{category.slug} · ordem {category.order ?? 0}
                    {category.description ? ` · ${category.description}` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleActive(category)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${
                    category.active === false
                      ? "bg-muted text-muted-foreground"
                      : "bg-emerald-100 text-emerald-800"
                  }`}
                >
                  {category.active === false ? "Inativa" : "Ativa"}
                </button>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(category)}
                    aria-label={`Editar ${category.name}`}
                    className="grid h-8 w-8 place-items-center rounded-lg border border-black/10 text-muted-foreground hover:text-[#0F4C36]"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => askDelete(category)}
                    aria-label={`Excluir ${category.name}`}
                    className="grid h-8 w-8 place-items-center rounded-lg border border-black/10 text-muted-foreground hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-heading text-lg">
              {editing ? "Editar categoria" : "Nova categoria"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={save} className="space-y-3">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-muted-foreground">Nome</span>
              <input
                value={form.name}
                onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
                className="h-11 w-full rounded-xl border border-black/10 px-3 text-sm outline-none focus:border-[#0F4C36]"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-muted-foreground">Ícone</span>
              <select
                value={form.icon}
                onChange={(event) => setForm((prev) => ({ ...prev, icon: event.target.value }))}
                className="h-11 w-full rounded-xl border border-black/10 px-3 text-sm outline-none"
              >
                {ICON_OPTIONS.map((icon) => (
                  <option key={icon} value={icon}>
                    {icon}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-muted-foreground">Descrição</span>
              <input
                value={form.description}
                onChange={(event) => setForm((prev) => ({ ...prev, description: event.target.value }))}
                className="h-11 w-full rounded-xl border border-black/10 px-3 text-sm outline-none focus:border-[#0F4C36]"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-muted-foreground">Ordem</span>
                <input
                  value={form.order}
                  onChange={(event) => setForm((prev) => ({ ...prev, order: event.target.value }))}
                  inputMode="numeric"
                  className="h-11 w-full rounded-xl border border-black/10 px-3 text-sm outline-none focus:border-[#0F4C36]"
                />
              </label>
              <label className="flex items-end gap-2 pb-3 text-sm">
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={(event) => setForm((prev) => ({ ...prev, active: event.target.checked }))}
                  className="h-4 w-4 accent-[#0F4C36]"
                />
                Categoria ativa
              </label>
            </div>
            {editing && (
              <p className="text-[11px] text-muted-foreground">
                O endereço da categoria (/{editing.slug}) é mantido para não quebrar os produtos já cadastrados.
              </p>
            )}
            <button
              type="submit"
              disabled={saving}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[#0F4C36] py-3 text-sm font-semibold text-white disabled:opacity-50"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Salvar categoria
            </button>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(deleting)} onOpenChange={(value) => !value && setDeleting(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-heading text-lg">Excluir categoria</DialogTitle>
          </DialogHeader>
          {deleting && (
            <div className="space-y-3">
              <p className="text-sm">
                A categoria <strong>{deleting.category.name}</strong> será excluída.
              </p>
              {deleting.count > 0 ? (
                <>
                  <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
                    Existem {deleting.count} produtos nesta categoria. Escolha para onde transferi-los antes de excluir.
                  </p>
                  <label className="block">
                    <span className="mb-1 block text-xs font-medium text-muted-foreground">Transferir produtos para</span>
                    <select
                      value={transferTo}
                      onChange={(event) => setTransferTo(event.target.value)}
                      className="h-11 w-full rounded-xl border border-black/10 px-3 text-sm outline-none"
                    >
                      <option value="">Selecione a categoria</option>
                      {categories
                        .filter((category) => category.id !== deleting.category.id)
                        .map((category) => (
                          <option key={category.id} value={category.slug}>
                            {category.name}
                          </option>
                        ))}
                    </select>
                  </label>
                </>
              ) : (
                <p className="text-xs text-muted-foreground">Esta categoria não possui produtos.</p>
              )}
              <button
                type="button"
                onClick={confirmDelete}
                disabled={saving || (deleting.count > 0 && !transferTo)}
                className="w-full rounded-full bg-rose-600 py-3 text-sm font-semibold text-white disabled:opacity-50"
              >
                {deleting.count > 0 ? "Transferir e excluir" : "Excluir categoria"}
              </button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}