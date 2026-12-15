import { createFileRoute, Outlet } from "@tanstack/react-router";
import { CartProvider } from "@/lib/cart";
import { useCategories, useSettings } from "@/lib/queries";
import SiteHeader from "@/components/site/SiteHeader";
import SiteFooter from "@/components/site/SiteFooter";
import MobileTabBar from "@/components/site/MobileTabBar";
import CartDrawer from "@/components/site/CartDrawer";

export const Route = createFileRoute("/_site")({
  component: SiteLayout,
});

function SiteLayout() {
  const settings = useSettings();
  const categories = useCategories();

  return (
    <CartProvider>
      <div className="flex min-h-screen flex-col">
        <SiteHeader settings={settings} categories={categories} />
        <main className="flex-1 pb-20 md:pb-0">
          <Outlet />
        </main>
        <SiteFooter settings={settings} categories={categories} />
      </div>
      <MobileTabBar />
      <CartDrawer />
    </CartProvider>
  );
}