import { Link, useRouterState } from "@tanstack/react-router";
import { Home, LayoutGrid, Search, ShoppingBag } from "lucide-react";
import { useCart } from "@/lib/cart";

const items = [
  { to: "/", label: "Início", icon: Home, exact: true },
  { to: "/catalogo", label: "Categorias", icon: LayoutGrid },
  { to: "/catalogo", label: "Buscar", icon: Search, search: { foco: "busca" } },
];

export default function MobileTabBar() {
  const { count, openCart } = useCart();
  const pathname = useRouterState({ select: (state) => state.location.pathname });

  return (
    <nav
      aria-label="Navegação principal"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-black/5 bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <ul className="grid grid-cols-4">
        {items.map((item) => {
          const Icon = item.icon;
          const active = item.exact ? pathname === item.to : pathname.startsWith(item.to) && item.label !== "Buscar";
          return (
            <li key={item.label}>
              <Link
                to={item.to}
                search={item.search}
                className={`flex flex-col items-center gap-1 py-2.5 text-[10px] font-medium transition ${
                  active ? "text-brand" : "text-muted-foreground"
                }`}
              >
                <Icon className="h-5 w-5" strokeWidth={1.7} />
                {item.label}
              </Link>
            </li>
          );
        })}
        <li>
          <button
            type="button"
            onClick={openCart}
            className="relative flex w-full flex-col items-center gap-1 py-2.5 text-[10px] font-medium text-muted-foreground"
          >
            <ShoppingBag className="h-5 w-5" strokeWidth={1.7} />
            Carrinho
            {count > 0 && (
              <span className="absolute right-[22%] top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-clay px-1 text-[9px] font-semibold text-white">
                {count}
              </span>
            )}
          </button>
        </li>
      </ul>
    </nav>
  );
}