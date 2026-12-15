import { createFileRoute, Outlet } from "@tanstack/react-router";
import AdminShell from "@/components/admin/AdminShell";
import { requireAdminSession } from "@/lib/admin-guard";

export const Route = createFileRoute("/_admin")({
  ssr: false,
  beforeLoad: () => requireAdminSession(),
  component: AdminLayout,
});

// O painel abre com a senha administrativa: nenhuma conta de e-mail é necessária.
function AdminLayout() {
  return (
    <AdminShell>
      <Outlet />
    </AdminShell>
  );
}