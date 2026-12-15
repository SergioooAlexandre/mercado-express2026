import { useMemo, useState } from "react";
import { Plus, ScanBarcode, Search, Star, Zap } from "lucide-react";
import ProductPhoto from "@/components/site/ProductPhoto";
import { CategoryIcon } from "@/components/site/CategoryIcon";
import { brl } from "@/lib/format";

export default function ProductPicker({ products, categories, onAdd, onManual, inputRef }) {
  const [term, setTerm] = useState("");
  const [category, setCategory] = useState("");
  const [flash, setFlash] = useState("");

  const list = useMemo(() => {
    const search = term.trim().toLowerCase();
    return products.filter((product) => {
      const matchesCategory = !category || product.category === category;
      const matchesTerm =
        !search ||
        product.name.toLowerCase().includes(search) ||
        (product.barcode || "").includes(search) ||
        (product.subcategory || "").toLowerCase().includes(search);
      return matchesCategory && matchesTerm;
    });
  }, [products, term, category]);

  const favorites = useMemo(
    () => products.filter((product) => product.best_seller && Number(product.stock) > 0).slice(0, 8),
    [products],
  );

  const add = (product) => {
    onAdd(product);
    setFlash(product.id);
    window.setTimeout(() => setFlash(""), 320);
  };

  const submit = (event) => {
    event.preventDefault();
    const code = term.trim();
    if (!code) return;
    const exact = products.find((product) => product.barcode && product.barcode === code);
    const target = exact || (list.length === 1 ? list[0] : null);
    if (target) {
      add(target);
      setTerm("");
      return;
    }
    if (list.length === 0) setTerm(code);
  };

  return (
    <section className="flex min-h-0 flex-col rounded-2xl border border-white/10 bg-[#0e2119] p-3">
      <div className="flex gap-2">
        <form onSubmit={submit} className="relative flex-1">
          <ScanBarcode className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#E65A28]" />
          <input
            ref={inputRef}
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            placeholder="Passe o código de barras ou digite o nome (F2)"
            aria-label="Código de barras ou nome do produto"
            className="h-14 w-full rounded-xl border border-white/10 bg-[#08150f] pl-11 pr-4 text-sm text-[#eaf3ef] outline-none transition placeholder:text-white/30 focus:border-[#E65A28] focus:ring-2 focus:ring-[#E65A28]/25"
          />
        </form>
        <button
          type="button"
          onClick={submit}
          className="inline-flex h-14 items-center gap-2 rounded-xl bg-[#0F4C36] px-4 text-sm font-semibold text-white transition hover:bg-[#135e43]"
        >
          <Search className="h-4 w-4" /> <span className="hidden sm:inline">Pesquisar</span>
        </button>
        <button
          type="button"
          onClick={onManual}
          className="inline-flex h-14 items-center gap-2 rounded-xl border border-white/10 px-4 text-sm font-medium text-white/70 transition hover:bg-white/5 hover:text-white"
        >
          <Plus className="h-4 w-4" /> <span className="hidden sm:inline">Manual</span>
        </button>
      </div>

      {favorites.length > 0 && (
        <div className="mt-3">
          <p className="mb-1.5 flex items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] text-white/40">
            <Star className="h-3 w-3" /> Mais vendidos
          </p>
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
            {favorites.map((product) => (
              <button
                key={product.id}
                type="button"
                onClick={() => add(product)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[11px] font-medium text-white/80 transition hover:border-[#E65A28]/50 hover:text-white"
              >
                <Zap className="h-3 w-3 text-[#E65A28]" />
                {product.name.length > 22 ? `${product.name.slice(0, 22)}…` : product.name}
                <span className="text-white/40">{brl(product.promo_price_cents ?? product.price_cents)}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="no-scrollbar mt-3 flex gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setCategory("")}
          className={`shrink-0 rounded-lg px-3 py-1.5 text-[11px] font-semibold transition ${
            category === "" ? "bg-[#E65A28] text-white" : "bg-white/5 text-white/60 hover:text-white"
          }`}
        >
          Todas
        </button>
        {categories.map((item) => (
          <button
            key={item.slug}
            type="button"
            onClick={() => setCategory(item.slug)}
            className={`flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-semibold transition ${
              category === item.slug ? "bg-[#E65A28] text-white" : "bg-white/5 text-white/60 hover:text-white"
            }`}
          >
            <CategoryIcon name={item.icon} className="h-3.5 w-3.5" />
            {item.name}
          </button>
        ))}
      </div>

      <div className="mt-3 min-h-0 flex-1 overflow-y-auto pr-1">
        {list.length === 0 ? (
          <div className="grid h-full place-items-center py-10 text-center">
            <div>
              <p className="text-sm text-white/60">Nenhum produto encontrado.</p>
              <p className="mt-1 text-xs text-white/30">Confira o código ou cadastre o produto no painel.</p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
            {list.map((product) => {
              const price = product.promo_price_cents ?? product.price_cents;
              const soldOut = Number(product.stock) <= 0;
              return (
                <button
                  key={product.id}
                  type="button"
                  disabled={soldOut}
                  onClick={() => add(product)}
                  className={`group flex flex-col gap-1.5 rounded-xl border p-2 text-left transition disabled:cursor-not-allowed disabled:opacity-40 ${
                    flash === product.id
                      ? "border-[#E65A28] bg-[#E65A28]/15"
                      : "border-white/10 bg-white/5 hover:border-[#E65A28]/50 hover:bg-white/10"
                  }`}
                >
                  <div className="h-16 w-full overflow-hidden rounded-lg bg-white/5">
                    <ProductPhoto product={product} className="h-full w-full object-contain p-1.5" />
                  </div>
                  <p className="line-clamp-2 text-[11px] font-medium leading-snug text-white/90">{product.name}</p>
                  <div className="flex items-center justify-between">
                    <span className="font-heading text-sm font-semibold text-[#7fd6b0]">{brl(price)}</span>
                    <span className="text-[10px] text-white/40">
                      {soldOut ? "esgotado" : `${product.stock} ${product.unit}`}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}