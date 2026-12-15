import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Leaf, MapPin, Search, ShoppingBag, User } from "lucide-react";
import { CategoryIcon } from "@/components/site/CategoryIcon";
import StoreInfoDialog from "@/components/site/StoreInfoDialog";
import { useCart } from "@/lib/cart";
import { useAuth } from "@/lib/AuthContext";
import { brl } from "@/lib/format";

export default function SiteHeader({ settings, categories = [] }) {
  const { count, openCart } = useCart();
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [term, setTerm] = useState("");
  const [infoOpen, setInfoOpen] = useState(false);

  const submit = (event) => {
    event.preventDefault();
    const q = term.trim();
    navigate({ to: "/catalogo", search: q ? { q } : {} });
  };

  const freeShipping =
    settings.free_delivery_above_cents > 0
      ? `Frete grátis acima de ${brl(settings.free_delivery_above_cents)}`
      : `Entrega a partir de ${brl(settings.delivery_fee_cents)}`;

  return (
    <header className="sticky top-0 z-40 border-b border-black/5 bg-background/95 backdrop-blur">
      <div className="hidden bg-brand text-primary-foreground lg:block">
        <div className="mx-container flex items-center justify-between py-2 text-xs">
          <span className="tracking-wide">{freeShipping} · Entrega em {settings.delivery_estimate}</span>
          <div className="flex items-center gap-5">
            <span className="opacity-90">{settings.hours}</span>
            <a
              href={`https://wa.me/${settings.whatsapp}`}
              target="_blank"
              rel="noreferrer"
              className="font-medium underline-offset-4 hover:underline"
            >
              Fale com a loja
            </a>
          </div>
        </div>
      </div>

      <div className="mx-container">
        <div className="flex items-center gap-3 py-3 lg:gap-6">
          <Link to="/" className="flex shrink-0 items-center gap-2">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-brand text-primary-foreground">
              <Leaf className="h-5 w-5" strokeWidth={1.7} />
            </span>
            <span className="font-heading text-base font-semibold leading-none tracking-tight sm:text-lg">
              {settings.store_name}
            </span>
          </Link>

          <form onSubmit={submit} className="hidden flex-1 lg:block">
            <div className="relative">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={term}
                onChange={(event) => setTerm(event.target.value)}
                placeholder="Busque por produto ou categoria"
                aria-label="Buscar produtos"
                className="h-11 w-full rounded-full border border-black/10 bg-white pl-11 pr-4 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15"
              />
            </div>
          </form>

          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => setInfoOpen(true)}
              className="hidden items-center gap-2 rounded-full border border-black/10 px-3 py-2 text-left text-xs transition hover:border-brand/40 sm:flex"
            >
              <MapPin className="h-4 w-4 text-clay" />
              <span className="leading-tight">
                <span className="block text-[10px] uppercase tracking-widest text-muted-foreground">
                  Entregar em
                </span>
                <span className="block font-medium">Áreas de entrega</span>
              </span>
            </button>

            <Link
              to={isAuthenticated ? "/minha-conta" : "/login"}
              search={isAuthenticated ? undefined : { returnTo: "/minha-conta" }}
              aria-label={isAuthenticated ? "Minha conta" : "Entrar na conta"}
              className="grid h-11 w-11 place-items-center rounded-full border border-black/10 bg-white text-brand transition hover:border-brand/40"
            >
              <User className="h-5 w-5" />
            </Link>

            <button
              type="button"
              onClick={openCart}
              aria-label={`Abrir carrinho com ${count} itens`}
              className="relative grid h-11 w-11 place-items-center rounded-full bg-brand text-primary-foreground transition hover:bg-brand/90"
            >
              <ShoppingBag className="h-5 w-5" />
              {count > 0 && (
                <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-clay px-1 text-[11px] font-semibold text-white">
                  {count}
                </span>
              )}
            </button>
          </div>
        </div>

        <form onSubmit={submit} className="pb-3 lg:hidden">
          <div className="relative">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              placeholder="O que você precisa hoje?"
              aria-label="Buscar produtos"
              className="h-11 w-full rounded-full border border-black/10 bg-white pl-11 pr-4 text-sm outline-none focus:border-brand"
            />
          </div>
        </form>

        <nav aria-label="Categorias" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-3 sm:mx-0 sm:px-0">
          <Link
            to="/catalogo"
            className="shrink-0 rounded-full border border-black/10 bg-white px-3.5 py-2 text-xs font-medium text-foreground transition hover:border-brand/40 hover:text-brand"
          >
            Tudo
          </Link>
          {categories.map((category) => (
            <Link
              key={category.slug}
              to="/catalogo"
              search={{ categoria: category.slug }}
              className="flex shrink-0 items-center gap-1.5 rounded-full border border-black/10 bg-white px-3.5 py-2 text-xs font-medium text-foreground transition hover:border-brand/40 hover:text-brand"
            >
              <CategoryIcon name={category.icon} className="h-3.5 w-3.5 text-clay" />
              {category.name}
            </Link>
          ))}
        </nav>
      </div>

      <StoreInfoDialog settings={settings} open={infoOpen} onOpenChange={setInfoOpen} />
    </header>
  );
}