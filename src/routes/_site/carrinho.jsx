import { createFileRoute, Link } from "@tanstack/react-router";
import { ShoppingBag, Trash2 } from "lucide-react";
import QtyStepper from "@/components/site/QtyStepper";
import ProductPhoto from "@/components/site/ProductPhoto";
import { useCart } from "@/lib/cart";
import { useSettings } from "@/lib/queries";
import { brl, priceOf } from "@/lib/format";

export const Route = createFileRoute("/_site/carrinho")({
  head: () => ({ meta: [{ title: "Seu carrinho — MERCADO EXPRESS" }] }),
  component: CartPage,
});

function CartPage() {
  const { items, setQty, remove, subtotal, savings, clear } = useCart();
  const settings = useSettings();
  const missingForFreeShipping = Math.max(0, settings.free_delivery_above_cents - subtotal);
  const belowMinimum = subtotal > 0 && subtotal < settings.min_order_cents;

  if (items.length === 0) {
    return (
      <div className="mx-container flex flex-col items-center gap-3 py-24 text-center">
        <span className="grid h-16 w-16 place-items-center rounded-full bg-cream">
          <ShoppingBag className="h-7 w-7 text-brand/60" />
        </span>
        <h1 className="font-heading text-2xl font-semibold">Seu carrinho está vazio</h1>
        <p className="max-w-sm text-sm text-muted-foreground">
          Explore o catálogo e adicione os produtos que você precisa para a semana.
        </p>
        <Link to="/catalogo" className="mt-2 rounded-full bg-brand px-5 py-2.5 text-sm font-medium text-primary-foreground">
          Ver produtos
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-container py-8">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="font-heading text-3xl font-semibold tracking-tight">Seu carrinho</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {items.length} {items.length === 1 ? "item" : "itens"} selecionados
          </p>
        </div>
        <button
          type="button"
          onClick={clear}
          className="text-xs font-medium text-muted-foreground underline-offset-4 hover:text-destructive hover:underline"
        >
          Limpar carrinho
        </button>
      </div>

      <div className="mt-6 grid gap-8 lg:grid-cols-[1.6fr_1fr]">
        <ul className="divide-y divide-black/5 rounded-2xl border border-black/5 bg-white">
          {items.map((item) => (
            <li key={item.id} className="flex gap-4 p-4">
              <Link
                to="/produto/$slug"
                params={{ slug: item.slug }}
                className="h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-black/5 bg-cream"
              >
                <ProductPhoto product={item} className="h-full w-full object-contain p-2" />
              </Link>
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Link
                      to="/produto/$slug"
                      params={{ slug: item.slug }}
                      className="text-sm font-medium hover:text-brand"
                    >
                      {item.name}
                    </Link>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {brl(priceOf(item))} por {item.unit === "un" ? "unidade" : item.unit}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => remove(item.id)}
                    aria-label={`Remover ${item.name}`}
                    className="text-muted-foreground transition hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-auto flex items-center justify-between gap-2 pt-3">
                  <QtyStepper product={item} value={item.qty} onChange={(value) => setQty(item.id, value)} size="sm" />
                  <span className="font-heading text-lg font-semibold">{brl(priceOf(item) * item.qty)}</span>
                </div>
              </div>
            </li>
          ))}
        </ul>

        <aside className="h-fit rounded-2xl border border-black/5 bg-white p-5 lg:sticky lg:top-32">
          <h2 className="font-heading text-lg font-semibold">Resumo do pedido</h2>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Subtotal</dt>
              <dd className="font-medium">{brl(subtotal)}</dd>
            </div>
            {savings > 0 && (
              <div className="flex justify-between text-brand">
                <dt>Descontos</dt>
                <dd className="font-medium">- {brl(savings)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Entrega</dt>
              <dd className="font-medium">calculada no checkout</dd>
            </div>
          </dl>

          <div className="mt-4 flex items-baseline justify-between border-t border-black/5 pt-4">
            <span className="text-sm text-muted-foreground">Total parcial</span>
            <span className="font-heading text-2xl font-semibold">{brl(subtotal)}</span>
          </div>

          {missingForFreeShipping > 0 && (
            <p className="mt-3 rounded-xl bg-cream px-3 py-2 text-xs text-brand">
              Faltam {brl(missingForFreeShipping)} para o frete grátis.
            </p>
          )}
          {belowMinimum && (
            <p className="mt-3 rounded-xl bg-clay-soft px-3 py-2 text-xs text-clay">
              Pedido mínimo de {brl(settings.min_order_cents)}.
            </p>
          )}

          <Link
            to="/checkout"
            className="mt-5 block w-full rounded-full bg-brand py-3 text-center text-sm font-semibold text-primary-foreground transition hover:bg-brand/90"
          >
            Finalizar pedido
          </Link>
          <Link
            to="/catalogo"
            className="mt-2 block w-full rounded-full border border-black/10 py-2.5 text-center text-sm font-medium transition hover:border-brand/40"
          >
            Continuar comprando
          </Link>
        </aside>
      </div>
    </div>
  );
}