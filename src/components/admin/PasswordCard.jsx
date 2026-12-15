import { useState } from "react";
import { KeyRound, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { getAdminToken } from "@/lib/admin-db";

const field =
  "w-full rounded-xl border border-black/10 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#0F4C36]";

export default function PasswordCard() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setError("");

    if (!current) return setError("Informe a senha atual do painel.");
    if (next.length < 8) return setError("A nova senha precisa ter pelo menos 8 caracteres.");
    if (!/[a-zA-Z]/.test(next) || !/[0-9]/.test(next)) return setError("Use pelo menos uma letra e um número.");
    if (next !== confirm) return setError("A confirmação não confere com a nova senha.");

    setBusy(true);
    try {
      const response = await fetch("/api/admin/password", {
        method: "POST",
        headers: { "content-type": "application/json", "x-admin-token": getAdminToken() },
        body: JSON.stringify({ current_password: current, new_password: next }),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setError(data.error || "Não foi possível alterar a senha.");
        return;
      }

      setCurrent("");
      setNext("");
      setConfirm("");
      toast.success("Senha do painel atualizada");
    } catch {
      setError("Não foi possível alterar a senha. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-4 rounded-2xl border border-black/5 bg-white p-5">
      <div className="flex items-center gap-2">
        <ShieldCheck className="h-4 w-4 text-[#0F4C36]" />
        <h2 className="font-heading text-base font-semibold">Segurança do painel</h2>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        A senha do painel é exclusiva e guardada com segurança no servidor. Nenhum e-mail é necessário para entrar.
      </p>

      <form onSubmit={submit} className="mt-4 grid gap-3 sm:grid-cols-3">
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-muted-foreground">Senha atual</span>
          <input
            type="password"
            value={current}
            onChange={(event) => {
              setCurrent(event.target.value);
              setError("");
            }}
            autoComplete="current-password"
            className={field}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-muted-foreground">Nova senha</span>
          <input
            type="password"
            value={next}
            onChange={(event) => {
              setNext(event.target.value);
              setError("");
            }}
            autoComplete="new-password"
            className={field}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-muted-foreground">Confirmar nova senha</span>
          <input
            type="password"
            value={confirm}
            onChange={(event) => {
              setConfirm(event.target.value);
              setError("");
            }}
            autoComplete="new-password"
            className={field}
          />
        </label>

        {error && (
          <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive sm:col-span-3">
            {error}
          </p>
        )}

        <div className="sm:col-span-3">
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-full bg-[#0F4C36] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
            Atualizar senha
          </button>
          <p className="mt-2 text-[11px] text-muted-foreground">
            Mínimo de 8 caracteres, com pelo menos uma letra e um número.
          </p>
        </div>
      </form>
    </section>
  );
}