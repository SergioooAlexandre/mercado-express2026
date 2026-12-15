import { Link } from "@tanstack/react-router";
import { ShoppingBag, Trash2 } from "lucide-react";
import QtyStepper from "@/components/site/QtyStepper";
import ProductPhoto from "@/components/site/ProductPhoto";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useCart } from "@/lib/cart";
import { brl, priceOf } from "@/lib/format";

export default function CartDrawer() {
  const { items, isOpen, closeCart, setQty, remove, subtotal, savings, count } = useCart();

  return (
    <Sheet open={isOpen} onOpenChange={(open) => (open ? null : closeCart())}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
        <SheetHeader className="border-b border-black/5 px-5 py-4">
          <SheetTitle className="flex items-center gap-2 font-heading text-lg">
            <ShoppingBag className="h-5 w-5 text-brand" />
            Seu carrinho {count > 0 && <span className="text-sm font-normal text-muted-foreground">({count})</span>}
          </SheetTitle>
        </SheetHeader>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
            <span className="grid h-16 w-16 place-items-center rounded-full bg-cream">
              <ShoppingBag className="h-7 w-7 text-brand/60" />
            </span>
            <p className="font-heading text-lg">Seu carrinho está vazio</p>
            <p className="text-sm text-muted-foreground">
              Escolha produtos frescos e monte sua compra em poucos minutos.
            </p>
            <Link
              to="/catalogo"
              onClick={closeCart}
              className="mt-2 rounded-full bg-brand px-5 py-2.5 text-sm font-medium text-primary-foreground"
            >
              Ver produtos
            </Link>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto px-5 py-4">
              <ul className="space-y-4">
                {items.map((item) => (
                  <li key={item.id} className="flex gap-3">
                    <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-black/5 bg-cream">
                      <ProductPhoto product={item} className="h-full w-full object-contain p-2" />
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col">
                      <div className="flex items-start justify-between gap-2">
                        <p className="line-clamp-2 text-sm font-medium leading-snug">{item.name}</p>
                        <button
                          type="button"
                          onClick={() => remove(item.id)}
                          aria-label={`Remover ${item.name}`}
                          className="text-muted-foreground transition hover:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {brl(priceOf(item))} · {item.unit === "un" ? "unidade" : item.unit}
                      </p>
                      <div className="mt-auto flex items-center justify-between gap-2 pt-2">
                        <QtyStepper
                          product={item}
                          value={item.qty}
                          onChange={(value) => setQty(item.id, value)}
                          size="sm"
                        />
                        <span className="text-sm font-semibold">{brl(priceOf(item) * item.qty)}</span>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-3 border-t border-black/5 bg-cream/60 px-5 py-4">
              {savings > 0 && (
                <div className="flex items-center justify-between text-sm text-brand">
                  <span>Economia em promoções</span>
                  <span className="font-medium">- {brl(savings)}</span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Subtotal</span>
                <span className="font-heading text-xl font-semibold">{brl(subtotal)}</span>
              </div>
              <Link
                to="/carrinho"
                onClick={closeCart}
                className="block w-full rounded-full bg-brand py-3 text-center text-sm font-semibold text-primary-foreground transition hover:bg-brand/90"
              >
                Finalizar pedido
              </Link>
              <button
                type="button"
                onClick={closeCart}
                className="w-full rounded-full border border-black/10 py-2.5 text-sm font-medium transition hover:border-brand/40"
              >
                Continuar comprando
              </button>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}