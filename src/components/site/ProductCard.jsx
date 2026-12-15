import { Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import ProductPhoto from "@/components/site/ProductPhoto";
import { useCart } from "@/lib/cart";
import { brl, discountPercent, formatQty, priceOf, UNIT_LABEL } from "@/lib/format";

export default function ProductCard({ product }) {
  const { add } = useCart();
  const off = discountPercent(product);
  const available = product.stock > 0 && product.active !== false;
  const minQty = product.min_qty || (product.unit === "kg" || product.unit === "l" ? 0.5 : 1);

  const handleAdd = () => {
    if (!available) return;
    add(product, minQty, true);
    toast.success(`${product.name} adicionado ao carrinho`);
  };

  return (
    <article className="group flex flex-col">
      <Link
        to="/produto/$slug"
        params={{ slug: product.slug }}
        className="relative block aspect-[4/5] overflow-hidden rounded-2xl border border-black/5 bg-cream"
      >
        <ProductPhoto
          product={product}
          className="h-full w-full object-contain p-4 transition-transform duration-500 group-hover:scale-[1.04]"
        />
        {off > 0 && (
          <span className="absolute left-3 top-3 rounded-full bg-clay px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-white">
            -{off}%
          </span>
        )}
        {!available && (
          <span className="absolute inset-x-3 bottom-3 rounded-full bg-foreground/85 px-3 py-1.5 text-center text-[11px] font-semibold uppercase tracking-wide text-white">
            Indisponível
          </span>
        )}
      </Link>

      <div className="mt-3 flex flex-1 flex-col">
        <p className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
          {product.unit === "un" ? "Unidade" : UNIT_LABEL[product.unit] || "Unidade"}
          {product.subcategory ? ` · ${product.subcategory}` : ""}
        </p>
        <Link
          to="/produto/$slug"
          params={{ slug: product.slug }}
          className="mt-1 line-clamp-2 font-heading text-[15px] font-medium leading-snug text-foreground hover:text-brand"
        >
          {product.name}
        </Link>
        <div className="mt-auto flex items-end justify-between gap-2 pt-3">
          <div>
            {off > 0 && (
              <p className="text-xs text-muted-foreground line-through">{brl(product.price_cents)}</p>
            )}
            <p className="font-heading text-lg font-semibold text-foreground">{brl(priceOf(product))}</p>
            <p className="text-[11px] text-muted-foreground">
              {formatQty(minQty, product.unit).replace(/^[\d.,]+\s/, "")}
            </p>
          </div>
          <button
            type="button"
            onClick={handleAdd}
            disabled={!available}
            aria-label={`Adicionar ${product.name} ao carrinho`}
            className="grid h-11 w-11 place-items-center rounded-full bg-brand text-primary-foreground transition hover:bg-brand/90 active:scale-95 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
          >
            <Plus className="h-5 w-5" />
          </button>
        </div>
      </div>
    </article>
  );
}