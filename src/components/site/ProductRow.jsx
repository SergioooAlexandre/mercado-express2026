import { Link } from "@tanstack/react-router";
import ProductCard from "@/components/site/ProductCard";

export default function ProductRow({ title, subtitle, products = [], search = {}, tone }) {
  if (!products.length) return null;

  return (
    <section className={`py-8 ${tone === "cream" ? "bg-cream/70" : ""}`}>
      <div className="mx-container">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="font-heading text-2xl font-semibold tracking-tight sm:text-[28px]">{title}</h2>
            {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
          </div>
          <Link
            to="/catalogo"
            search={search}
            className="shrink-0 text-sm font-medium text-brand underline-offset-4 hover:underline"
          >
            Ver tudo
          </Link>
        </div>

        <div className="no-scrollbar -mx-4 mt-5 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0 lg:grid lg:grid-cols-5 lg:gap-6 lg:overflow-visible">
          {products.map((product) => (
            <div key={product.id} className="w-[46%] shrink-0 snap-start sm:w-[31%] lg:w-auto">
              <ProductCard product={product} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}