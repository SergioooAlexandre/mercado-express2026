import { Link, useRouterState } from "@tanstack/react-router";
import {
  Boxes,
  ExternalLink,
  LayoutDashboard,
  Leaf,
  LogOut,
  Package,
  Plug,
  PlugZap,
  ReceiptText,
  ScanBarcode,
  Settings,
  ShoppingBag,
  Tags,
  Users,
} from "lucide-react";
import { clearAdminToken } from "@/lib/admin-db";

const NAV = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { to: "/pdv", label: "Ponto de venda", icon: ScanBarcode },
  { to: "/pedidos", label: "Pedidos", icon: ShoppingBag },
  { to: "/vendas", label: "Vendas PDV", icon: ReceiptText },
  { to: "/produtos", label: "Produtos", icon: Package },
  { to: "/estoque", label: "Estoque", icon: Boxes },
  { to: "/categorias", label: "Categorias", icon: Tags },
  { to: "/clientes", label: "Clientes", icon: Users },
  { to: "/hardware", label: "Hardware do caixa", icon: PlugZap },
  { to: "/integracoes", label: "Integrações", icon: Plug },
  { to: "/configuracoes", label: "Configurações", icon: Settings },
];

export default function AdminShell({ children }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const signOut = () => {
    clearAdminToken();
    window.location.href = "/painel";
  };

  return (
    <div className="min-h-screen bg-[#0d1f19] text-[#eaf3ef] lg:flex">
      <aside className="lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:shrink-0 lg:border-r lg:border-white/10">
        <div className="flex items-center gap-2 px-5 py-5">
          <span className="grid h-9 w-9 place-items-center rounded-full bg-[#E65A28] text-white">
            <Leaf className="h-4 w-4" />
          </span>
          <div>
            <p className="font-heading text-sm font-semibold leading-none">MERCADO EXPRESS</p>
            <p className="mt-1 text-[10px] uppercase tracking-[0.2em] text-white/40">Painel</p>
          </div>
        </div>

        <nav className="no-scrollbar flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:gap-1 lg:px-3">
          {NAV.map((item) => {
            const active = item.exact ? pathname === item.to : pathname.startsWith(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`flex shrink-0 items-center gap-2 rounded-xl px-3 py-2.5 text-sm transition ${
                  active
                    ? "bg-white/10 font-medium text-white"
                    : "text-white/60 hover:bg-white/5 hover:text-white"
                }`}
              >
                <item.icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden border-t border-white/10 px-3 py-3 lg:block">
          <Link
            to="/"
            className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs text-white/60 transition hover:bg-white/5 hover:text-white"
          >
            <ExternalLink className="h-3.5 w-3.5" /> Ver a loja
          </Link>
          <button
            type="button"
            onClick={signOut}
            className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs text-white/60 transition hover:bg-white/5 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" /> Sair
          </button>
        </div>
      </aside>

      <div className="min-w-0 flex-1 bg-[#f7f5f1] text-foreground">
        <div
          className={
            pathname.startsWith("/pdv")
              ? "w-full px-3 py-4 sm:px-5"
              : "mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8"
          }
        >
          {children}
        </div>
        <div className="px-4 pb-6 lg:hidden">
          <button
            type="button"
            onClick={signOut}
            className="flex items-center gap-2 text-xs text-muted-foreground"
          >
            <LogOut className="h-3.5 w-3.5" /> Sair do painel
          </button>
        </div>
      </div>
    </div>
  );
}