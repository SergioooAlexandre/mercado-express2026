import { redirect } from "@tanstack/react-router";
import { clearAdminToken, getAdminToken } from "@/lib/admin-db";

// Entrada do painel: exige apenas a senha administrativa (sessão assinada no backend).
export async function requireAdminSession() {
  const token = getAdminToken();
  let authorized = false;

  if (token) {
    try {
      const response = await fetch("/api/admin/session", { headers: { "x-admin-token": token } });
      authorized = response.ok;
    } catch {
      authorized = false;
    }
  }

  if (!authorized) {
    clearAdminToken();
    throw redirect({ to: "/painel" });
  }

  return { authorized: true };
}