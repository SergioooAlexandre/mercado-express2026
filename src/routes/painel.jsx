import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Eye, EyeOff, Leaf, Loader2, Lock } from "lucide-react";
import { setAdminToken } from "@/lib/admin-db";
import { Image } from "@/components/ui/image";
import { useSettings } from "@/lib/queries";

export const Route = createFileRoute("/painel")({
  ssr: false,
  head: () => ({ meta: [{ title: "Acesso Administrativo — MERCADO EXPRESS" }] }),
  component: PanelLogin,
});

// Entrada do painel: apenas a senha administrativa, conferida no backend.
function PanelLogin() {
  const settings = useSettings();
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [locked, setLocked] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setError(data.error || "Não foi possível entrar.");
        setLocked(Boolean(data.locked));
        setBusy(false);
        return;
      }

      setAdminToken(data.token);
      window.location.href = "/dashboard";
    } catch {
      setError("Não foi possível entrar. Tente novamente.");
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-cream px-4 py-12">
      <div className="w-full max-w-sm">
        <Link
          to="/"
          className="mb-6 inline-flex items-center gap-2 rounded-full border border-black/10 bg-white px-4 py-2 text-xs font-medium text-muted-foreground transition hover:border-brand/40 hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Voltar para a loja
        </Link>

        <div className="flex flex-col items-center text-center">
          {settings.logo_url ? (
            <div className="h-16 w-16 overflow-hidden rounded-2xl bg-white p-1 shadow-sm">
              <Image src={settings.logo_url} alt={settings.store_name} fittingType="fit" className="h-full w-full object-contain" />
            </div>
          ) : (
            <span className="grid h-16 w-16 place-items-center rounded-2xl bg-brand text-primary-foreground">
              <Leaf className="h-8 w-8" strokeWidth={1.7} />
            </span>
          )}
          <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.22em] text-clay">
            {settings.store_name}
          </p>
          <h1 className="mt-1 font-heading text-2xl font-semibold tracking-tight">Acesso Administrativo</h1>
          <p className="mt-1 text-sm text-muted-foreground">Área restrita à equipe da loja</p>
        </div>

        <form onSubmit={submit} className="mt-8 rounded-2xl border border-black/5 bg-white p-6 card-shadow">
          <label htmlFor="admin-password" className="block">
            <span className="mb-1.5 block text-xs font-medium text-muted-foreground">Digite sua senha</span>
            <div className="relative">
              <Lock
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                id="admin-password"
                type={visible ? "text" : "password"}
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  setError("");
                }}
                placeholder="••••••••"
                autoComplete="current-password"
                autoFocus
                required
                className="h-12 w-full rounded-xl border border-black/10 bg-white pl-10 pr-11 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15"
              />
              <button
                type="button"
                onClick={() => setVisible((current) => !current)}
                aria-label={visible ? "Ocultar senha" : "Mostrar senha"}
                className="absolute right-1.5 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground transition hover:bg-cream hover:text-brand"
              >
                {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </label>

          {error && (
            <p role="alert" className="mt-3 rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy || locked}
            className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-brand text-sm font-semibold text-primary-foreground transition hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {busy ? "Entrando..." : "Entrar"}
          </button>
        </form>
      </div>
    </div>
  );
}