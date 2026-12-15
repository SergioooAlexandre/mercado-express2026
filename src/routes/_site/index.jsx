import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Clock, CreditCard, Leaf, ShoppingBasket, Truck } from "lucide-react";
import { Image } from "@/components/ui/image";
import ProductRow from "@/components/site/ProductRow";
import FeaturedGrid from "@/components/site/FeaturedGrid";
import { CategoryIcon } from "@/components/site/CategoryIcon";
import { useCategories, useProducts, useSettings } from "@/lib/queries";
import { brl } from "@/lib/format";
import { PRODUCT_IMAGES } from "@/lib/product-images";

export const Route = createFileRoute("/_site/")({
  head: () => ({
    meta: [
      { title: "MERCADO EXPRESS — Mercado online com entrega no mesmo dia" },
      {
        name: "description",
        content:
          "Compre hortifruti, açougue, padaria, bebidas e mercearia com entrega rápida. Ofertas do dia e entrega grátis acima do valor mínimo.",
      },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  const settings = useSettings();
  const categories = useCategories();
  const all = useProducts();

  const offers = all.filter((product) => product.is_promo).slice(0, 10);
  const bestSellers = all.filter((product) => product.best_seller).slice(0, 10);
  const featured = all.filter((product) => product.featured);
  const newest = [...all].slice(-10).reverse();
  const byCategory = (slug, limit = 10) => all.filter((product) => product.category === slug).slice(0, limit);

  return (
    <>
      <section className="mx-container pt-4 sm:pt-6">
        <div className="relative overflow-hidden rounded-3xl bg-brand text-primary-foreground">
          <Image
            src={PRODUCT_IMAGES.mercado}
            alt="Bancada de hortifruti com frutas e verduras frescas"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0b3527]/95 via-[#0b3527]/80 to-[#0b3527]/10" />
          <div className="relative flex flex-col gap-6 px-6 py-12 sm:px-10 sm:py-16 lg:w-[62%] lg:py-20">
            <span className="inline-flex w-fit items-center gap-2 rounded-full bg-primary-foreground/10 px-3 py-1.5 text-[11px] font-medium uppercase tracking-[0.18em]">
              <Leaf className="h-3.5 w-3.5" /> Frescor de mercado
            </span>
            <h1 className="font-heading text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
              O mercado do seu bairro, entregue hoje.
            </h1>
            <p className="max-w-md text-sm leading-relaxed text-primary-foreground/80 sm:text-base">
              Hortifruti colhido no dia, açougue com corte na hora e a mercearia completa da sua casa.
              Entrega em {settings.delivery_estimate} em {settings.neighborhoods.length} bairros.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                to="/catalogo"
                className="inline-flex items-center gap-2 rounded-full bg-clay px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-clay/90"
              >
                Comprar agora <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/catalogo"
                search={{ filtro: "promocoes" }}
                className="inline-flex items-center gap-2 rounded-full border border-primary-foreground/30 px-6 py-3.5 text-sm font-semibold transition hover:bg-primary-foreground/10"
              >
                Ofertas do dia
              </Link>
            </div>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {[
            { icon: Truck, title: "Entrega no mesmo dia", text: `${settings.delivery_estimate} na sua porta` },
            {
              icon: ShoppingBasket,
              title: "Frete grátis",
              text: `Em compras acima de ${brl(settings.free_delivery_above_cents)}`,
            },
            { icon: CreditCard, title: "Pague como quiser", text: "Pix, cartão na entrega ou dinheiro" },
          ].map((item) => (
            <div key={item.title} className="flex items-center gap-3 rounded-2xl border border-black/5 bg-white p-4">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-soft text-brand">
                <item.icon className="h-5 w-5" strokeWidth={1.6} />
              </span>
              <div>
                <p className="text-sm font-semibold">{item.title}</p>
                <p className="text-xs text-muted-foreground">{item.text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-container py-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="font-heading text-2xl font-semibold tracking-tight sm:text-[28px]">
              Navegue por categoria
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">Tudo o que você precisa, organizado por corredor.</p>
          </div>
          <Link to="/catalogo" className="shrink-0 text-sm font-medium text-brand hover:underline">
            Ver catálogo
          </Link>
        </div>

        <div className="no-scrollbar -mx-4 mt-5 flex gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-4 sm:px-0 lg:grid-cols-5 lg:gap-4">
          {categories.map((category) => (
            <Link
              key={category.slug}
              to="/catalogo"
              search={{ categoria: category.slug }}
              className="group flex w-[38%] shrink-0 flex-col gap-3 rounded-2xl border border-black/5 bg-white p-4 transition hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-md sm:w-auto"
            >
              <span className="grid h-11 w-11 place-items-center rounded-full bg-cream text-brand transition group-hover:bg-brand group-hover:text-primary-foreground">
                <CategoryIcon name={category.icon} />
              </span>
              <span className="text-sm font-medium leading-snug">{category.name}</span>
            </Link>
          ))}
        </div>
      </section>

      <ProductRow
        title="Ofertas do dia"
        subtitle="Preços que só valem hoje, enquanto durar o estoque."
        products={offers}
        search={{ filtro: "promocoes" }}
        tone="cream"
      />

      <FeaturedGrid products={featured} />

      <ProductRow
        title="Mais vendidos"
        subtitle="O que as famílias do bairro mais levam para casa."
        products={bestSellers}
        search={{ filtro: "mais-vendidos" }}
      />

      <ProductRow
        title="Hortifruti"
        subtitle="Frutas, legumes e verduras selecionados todas as manhãs."
        products={byCategory("hortifruti")}
        search={{ categoria: "hortifruti" }}
      />

      <ProductRow
        title="Açougue"
        subtitle="Cortes nobres e o básico do dia a dia, preparados na hora."
        products={byCategory("acougue")}
        search={{ categoria: "acougue" }}
        tone="cream"
      />

      <ProductRow
        title="Bebidas"
        subtitle="Geladas, prontas para acompanhar o seu churrasco."
        products={byCategory("bebidas")}
        search={{ categoria: "bebidas" }}
      />

      <ProductRow
        title="Limpeza"
        subtitle="Deixe a casa impecável sem sair de casa."
        products={byCategory("limpeza")}
        search={{ categoria: "limpeza" }}
        tone="cream"
      />

      <ProductRow
        title="Mercearia"
        subtitle="Os essenciais da despensa com preço de mercado."
        products={byCategory("mercearia")}
        search={{ categoria: "mercearia" }}
      />

      <ProductRow
        title="Recém-chegados"
        subtitle="Novidades que acabaram de chegar às prateleiras."
        products={newest}
        search={{ ordenar: "populares" }}
      />

      <section className="mx-container py-10">
        <div className="grid gap-6 rounded-3xl border border-black/5 bg-white p-6 sm:p-10 lg:grid-cols-[1.1fr_0.9fr]">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-clay">Como funciona</p>
            <h2 className="mt-2 font-heading text-3xl font-semibold tracking-tight">
              Do carrinho à sua cozinha em três passos
            </h2>
            <ol className="mt-6 space-y-4">
              {[
                "Monte seu carrinho escolhendo entrega em casa ou retirada na loja.",
                "Informe seus dados e escolha pagar com Pix, cartão na entrega ou dinheiro.",
                "Acompanhe o pedido pelo WhatsApp até chegar na sua porta.",
              ].map((step, index) => (
                <li key={step} className="flex gap-3 text-sm leading-relaxed">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-soft text-xs font-semibold text-brand">
                    {index + 1}
                  </span>
                  {step}
                </li>
              ))}
            </ol>
          </div>
          <div className="rounded-2xl bg-cream p-6">
            <div className="flex items-center gap-2 text-brand">
              <Clock className="h-4 w-4" />
              <p className="text-sm font-semibold">Horário de funcionamento</p>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">{settings.hours}</p>
            <p className="mt-4 text-sm font-semibold">Retirada na loja</p>
            <p className="text-sm text-muted-foreground">{settings.address}</p>
            <a
              href={`https://wa.me/${settings.whatsapp}`}
              target="_blank"
              rel="noreferrer"
              className="mt-5 inline-flex w-full items-center justify-center rounded-full bg-brand px-5 py-3 text-sm font-semibold text-primary-foreground transition hover:bg-brand/90"
            >
              Falar com a loja
            </a>
          </div>
        </div>
      </section>
    </>
  );
}