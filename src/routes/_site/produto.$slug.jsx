import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, ChevronRight, Clock, ShieldCheck, Truck } from "lucide-react";
import { toast } from "sonner";
import ProductCard from "@/components/site/ProductCard";
import ProductPhoto from "@/components/site/ProductPhoto";
import QtyStepper from "@/components/site/QtyStepper";
import { useCart } from "@/lib/cart";
import { useProduct, useProducts } from "@/lib/queries";
import { brl, discountPercent, formatQty, priceOf, UNIT_LABEL } from "@/lib/format";

export const Route = createFileRoute("/_site/produto/$slug")({
  head: ({ params }) => ({
    meta: [{ title: `${params.slug.replace(/-/g, " ")} — MERCADO EXPRESS` }],
  }),
  component: ProductPage,
});

function ProductPage() {
  const { slug } = Route.useParams();
  const { product, loading } = useProduct(slug);
  const related = useProducts({ categoria: product?.category });
  const { add } = useCart();
  const [qty, setQty] = useState(product?.min_qty || 1);

  if (loading) {
    return (
      <div className="mx-container grid gap-8 py-8 lg:grid-cols-2 lg:gap-12">
        <div className="aspect-square animate-pulse rounded-3xl bg-cream" />
        <div className="space-y-4">
          <div className="h-4 w-24 animate-pulse rounded-full bg-cream" />
          <div className="h-9 w-3/4 animate-pulse rounded-full bg-cream" />
          <div className="h-4 w-full animate-pulse rounded-full bg-cream" />
          <div className="h-12 w-40 animate-pulse rounded-full bg-cream" />
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="mx-container flex flex-col items-center gap-3 py-24 text-center">
        <h1 className="font-heading text-2xl font-semibold">Produto não encontrado</h1>
        <p className="text-sm text-muted-foreground">Este item pode ter saído do catálogo.</p>
        <Link to="/catalogo" className="mt-2 rounded-full bg-brand px-5 py-2.5 text-sm font-medium text-primary-foreground">
          Voltar ao catálogo
        </Link>
      </div>
    );
  }

  const off = discountPercent(product);
  const available = product.stock > 0;
  const suggestions = related.filter((item) => item.id !== product.id).slice(0, 5);

  return (
    <div className="mx-container py-6">
      <nav className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Link to="/" className="hover:text-brand">
          Início
        </Link>
        <ChevronRight className="h-3 w-3" />
        <Link to="/catalogo" search={{ categoria: product.category }} className="hover:text-brand">
          {product.category}
        </Link>
        <ChevronRight className="h-3 w-3" />
        <span className="truncate text-foreground">{product.name}</span>
      </nav>

      <div className="mt-6 grid gap-8 lg:grid-cols-2 lg:gap-12">
        <div className="relative aspect-square overflow-hidden rounded-3xl border border-black/5 bg-cream">
          <ProductPhoto product={product} className="h-full w-full object-contain p-8" />
          {off > 0 && (
            <span className="absolute left-4 top-4 rounded-full bg-clay px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-white">
              -{off}% hoje
            </span>
          )}
        </div>

        <div className="flex flex-col">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-clay">
            {product.subcategory} · {UNIT_LABEL[product.unit] || "unidade"}
          </p>
          <h1 className="mt-2 font-heading text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
            {product.name}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{product.description}</p>

          <div className="mt-6 flex items-end gap-3">
            {off > 0 && <span className="text-base text-muted-foreground line-through">{brl(product.price_cents)}</span>}
            <span className="font-heading text-4xl font-semibold">{brl(priceOf(product))}</span>
            <span className="pb-1 text-sm text-muted-foreground">
              / {formatQty(product.min_qty || 1, product.unit).replace(/^[\d.,]+\s/, "")}
            </span>
          </div>
          <p className={`mt-2 text-sm font-medium ${available ? "text-brand" : "text-clay"}`}>
            {available ? `Disponível em estoque` : "Indisponível no momento"}
          </p>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
            <QtyStepper product={product} value={qty} onChange={setQty} />
            <button
              type="button"
              disabled={!available}
              onClick={() => {
                add(product, qty, true);
                toast.success(`${product.name} adicionado ao carrinho`);
              }}
              className="flex-1 rounded-full bg-brand px-6 py-3.5 text-sm font-semibold text-primary-foreground transition hover:bg-brand/90 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
            >
              Adicionar ao carrinho · {brl(priceOf(product) * qty)}
            </button>
          </div>

          <ul className="mt-8 space-y-3 border-t border-black/5 pt-6 text-sm text-muted-foreground">
            <li className="flex items-center gap-2">
              <Truck className="h-4 w-4 text-brand" /> Entrega no mesmo dia em até 90 minutos
            </li>
            <li className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-brand" /> Retirada na loja em até 1 hora
            </li>
            <li className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-brand" /> Produto com procedência garantida
            </li>
            <li className="flex items-center gap-2">
              <Check className="h-4 w-4 text-brand" /> Vendido por {formatQty(product.min_qty || 1, product.unit)}
            </li>
          </ul>
        </div>
      </div>

      {suggestions.length > 0 && (
        <section className="mt-16">
          <h2 className="font-heading text-2xl font-semibold tracking-tight">Combina com este produto</h2>
          <div className="no-scrollbar -mx-4 mt-5 flex gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0 lg:grid lg:grid-cols-5 lg:gap-6 lg:overflow-visible">
            {suggestions.map((item) => (
              <div key={item.id} className="w-[46%] shrink-0 sm:w-[31%] lg:w-auto">
                <ProductCard product={item} />
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}