import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import ProductPhoto from "@/components/site/ProductPhoto";
import { CATEGORY_SEED } from "@/lib/categories";
import { brl, priceOf } from "@/lib/format";

const categoryName = (slug) => CATEGORY_SEED.find((item) => item.slug === slug)?.name || slug;

export default function FeaturedGrid({ products = [] }) {
  const gridRef = useRef(null);
  const [play, setPlay] = useState(false);

  useEffect(() => {
    const node = gridRef.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      setPlay(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setPlay(true);
            observer.disconnect();
          }
        });
      },
      { threshold: 0.2 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  if (products.length < 1) return null;

  return (
    <section className="py-10">
      <div className="mx-container">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-clay">
              Seleção da semana
            </p>
            <h2 className="mt-2 font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
              O que a nossa equipe escolheu
            </h2>
          </div>
          <Link
            to="/catalogo"
            search={{ filtro: "mais-vendidos" }}
            className="text-sm font-medium text-brand underline-offset-4 hover:underline"
          >
            Ver toda a seleção
          </Link>
        </div>

        <ul ref={gridRef} className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
          {products.slice(0, 3).map((product, index) => (
            <li key={product.id} className="flex">
              <article className={`feat-card flex flex-1 flex-col gap-4 ${play ? "play" : ""}`}>
                <div className="feat-text flex flex-wrap gap-2">
                  <span className="inline-flex h-7 w-[30px] items-center justify-center rounded-full bg-foreground text-[13px] font-medium text-background">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <Link
                    to="/catalogo"
                    search={{ categoria: product.category }}
                    className="inline-flex h-7 items-center rounded-full border border-foreground/30 px-2 text-[13px] capitalize text-foreground transition hover:border-foreground"
                  >
                    {categoryName(product.category)}
                  </Link>
                  {product.is_promo && (
                    <Link
                      to="/catalogo"
                      search={{ filtro: "promocoes" }}
                      className="inline-flex h-7 items-center rounded-full border border-clay/50 px-2 text-[13px] capitalize text-clay transition hover:border-clay"
                    >
                      Ofertas
                    </Link>
                  )}
                </div>

                <div className="feat-text flex flex-1 flex-col gap-2">
                  <h3 className="font-heading text-[26px] font-medium leading-[1.05] tracking-tight sm:text-[30px]">
                    <Link to="/produto/$slug" params={{ slug: product.slug }} className="hover:text-brand">
                      {product.name}
                    </Link>
                  </h3>
                  <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                    {product.description}
                  </p>
                  <p className="pt-1 font-heading text-lg font-semibold">{brl(priceOf(product))}</p>
                </div>

                <Link
                  to="/produto/$slug"
                  params={{ slug: product.slug }}
                  className="feat-media relative mt-auto block aspect-[306/379] overflow-hidden rounded-lg border border-foreground/20 bg-cream"
                >
                  <ProductPhoto
                    product={product}
                    className="feat-img absolute inset-0 h-full w-full object-contain p-6"
                  />
                </Link>
              </article>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}