import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { SlidersHorizontal } from "lucide-react";
import ProductCard from "@/components/site/ProductCard";
import { CategoryIcon } from "@/components/site/CategoryIcon";
import { useCategories, useProducts } from "@/lib/queries";

export const Route = createFileRoute("/_site/catalogo")({
  validateSearch: (search) => ({
    q: search.q || undefined,
    categoria: search.categoria || undefined,
    ordenar: search.ordenar || undefined,
    filtro: search.filtro || undefined,
  }),
  head: () => ({
    meta: [
      { title: "Catálogo completo — MERCADO EXPRESS" },
      {
        name: "description",
        content: "Explore todas as categorias do mercado: hortifruti, açougue, padaria, bebidas, limpeza e mais.",
      },
    ],
  }),
  component: CatalogPage,
});

const SORTS = [
  { value: undefined, label: "Relevância" },
  { value: "menor-preco", label: "Menor preço" },
  { value: "maior-preco", label: "Maior preço" },
  { value: "populares", label: "Mais vendidos" },
  { value: "promocoes", label: "Promoções" },
];

const FILTERS = [
  { value: undefined, label: "Todos" },
  { value: "promocoes", label: "Promoções" },
  { value: "mais-vendidos", label: "Mais vendidos" },
  { value: "disponiveis", label: "Disponíveis" },
];

function CatalogPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const categories = useCategories();
  const products = useProducts(search);

  const activeCategory = categories.find((category) => category.slug === search.categoria);
  const update = (patch) =>
    navigate({ to: "/catalogo", search: (prev) => ({ ...prev, ...patch }), replace: true });

  return (
    <div className="mx-container py-6">
      <div className="flex flex-col gap-1">
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-clay">
          {activeCategory ? "Categoria" : "Catálogo"}
        </p>
        <h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
          {search.q ? `Resultados para “${search.q}”` : activeCategory?.name || "Todos os produtos"}
        </h1>
        <p className="text-sm text-muted-foreground">
          {products.length} {products.length === 1 ? "produto encontrado" : "produtos encontrados"}
        </p>
      </div>

      <div className="no-scrollbar -mx-4 mt-5 flex gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
        <button
          type="button"
          onClick={() => update({ categoria: undefined })}
          className={`shrink-0 rounded-full border px-4 py-2 text-xs font-medium transition ${
            !search.categoria
              ? "border-brand bg-brand text-primary-foreground"
              : "border-black/10 bg-white text-foreground hover:border-brand/40"
          }`}
        >
          Todas as categorias
        </button>
        {categories.map((category) => (
          <button
            key={category.slug}
            type="button"
            onClick={() => update({ categoria: category.slug })}
            className={`flex shrink-0 items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-medium transition ${
              search.categoria === category.slug
                ? "border-brand bg-brand text-primary-foreground"
                : "border-black/10 bg-white text-foreground hover:border-brand/40"
            }`}
          >
            <CategoryIcon
              name={category.icon}
              className={`h-3.5 w-3.5 ${search.categoria === category.slug ? "text-primary-foreground" : "text-clay"}`}
            />
            {category.name}
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 border-y border-black/5 py-3">
        <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <SlidersHorizontal className="h-3.5 w-3.5" /> Filtrar
        </span>
        {FILTERS.map((filter) => (
          <button
            key={filter.label}
            type="button"
            onClick={() => update({ filtro: filter.value })}
            className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
              search.filtro === filter.value
                ? "bg-brand-soft text-brand"
                : "text-muted-foreground hover:bg-cream hover:text-foreground"
            }`}
          >
            {filter.label}
          </button>
        ))}

        <label className="ml-auto flex items-center gap-2 text-xs text-muted-foreground">
          Ordenar por
          <select
            value={search.ordenar || ""}
            onChange={(event) => update({ ordenar: event.target.value || undefined })}
            className="h-9 rounded-full border border-black/10 bg-white px-3 text-xs font-medium text-foreground outline-none focus:border-brand"
          >
            {SORTS.map((sort) => (
              <option key={sort.label} value={sort.value || ""}>
                {sort.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {products.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-20 text-center">
          <span className="grid h-16 w-16 place-items-center rounded-full bg-cream text-3xl">🔎</span>
          <h2 className="font-heading text-xl font-semibold">Nenhum produto encontrado</h2>
          <p className="max-w-sm text-sm text-muted-foreground">
            Tente outro termo de busca ou explore as categorias para encontrar o que precisa.
          </p>
          <Link
            to="/catalogo"
            className="mt-2 rounded-full bg-brand px-5 py-2.5 text-sm font-medium text-primary-foreground"
          >
            Limpar filtros
          </Link>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-6 xl:grid-cols-5">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}