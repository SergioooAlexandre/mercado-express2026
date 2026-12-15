import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Loader2, LogOut, MapPin, Star, Trash2, User } from "lucide-react";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import { AuthGateError, requireSignedIn } from "@/components/auth/AuthGate";
import { useAuth } from "@/lib/AuthContext";

export const Route = createFileRoute("/_site/minha-conta")({
  ssr: false,
  beforeLoad: requireSignedIn,
  errorComponent: AuthGateError,
  head: () => ({ meta: [{ title: "Minha conta — MERCADO EXPRESS" }] }),
  component: AccountPage,
});

function AccountPage() {
  const { user } = Route.useRouteContext();
  const { logout } = useAuth();
  const [addresses, setAddresses] = useState(null);
  const [busyId, setBusyId] = useState("");

  const load = async () => {
    const result = await base44.entities.CustomerAddress.filter({});
    const list = Array.isArray(result) ? result : result?.items || [];
    setAddresses(list.sort((a, b) => Number(b.is_default) - Number(a.is_default)));
  };

  useEffect(() => {
    load().catch(() => setAddresses([]));
  }, []);

  const remove = async (address) => {
    if (!window.confirm("Remover este endereço da sua conta?")) return;
    setBusyId(address.id);
    try {
      await base44.entities.CustomerAddress.delete(address.id);
      await load();
      toast.success("Endereço removido");
    } catch (error) {
      toast.error(error.message || "Não foi possível remover o endereço.");
    } finally {
      setBusyId("");
    }
  };

  const makeDefault = async (address) => {
    setBusyId(address.id);
    try {
      const list = addresses || [];
      for (const item of list) {
        await base44.entities.CustomerAddress.update(item.id, { is_default: item.id === address.id });
      }
      await load();
      toast.success("Endereço padrão atualizado");
    } catch (error) {
      toast.error(error.message || "Não foi possível atualizar o endereço.");
    } finally {
      setBusyId("");
    }
  };

  return (
    <div className="mx-container max-w-3xl py-8">
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-black/5 bg-white p-6">
        <div className="flex items-center gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-brand-soft text-brand">
            <User className="h-5 w-5" />
          </span>
          <div>
            <h1 className="font-heading text-2xl font-semibold tracking-tight">
              {user?.full_name || "Minha conta"}
            </h1>
            <p className="text-sm text-muted-foreground">{user?.email}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => logout()}
          className="inline-flex items-center gap-2 rounded-full border border-black/10 px-4 py-2 text-xs font-medium transition hover:border-brand/40"
        >
          <LogOut className="h-3.5 w-3.5" /> Sair da conta
        </button>
      </div>

      <section className="mt-5 rounded-2xl border border-black/5 bg-white p-6">
        <h2 className="flex items-center gap-2 font-heading text-lg font-semibold">
          <MapPin className="h-4 w-4 text-brand" /> Endereços salvos
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Usamos esses dados para preencher seu próximo pedido automaticamente.
        </p>

        {addresses === null ? (
          <div className="mt-4 flex items-center text-sm text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Carregando endereços...
          </div>
        ) : addresses.length === 0 ? (
          <p className="mt-4 rounded-xl bg-cream p-4 text-sm text-muted-foreground">
            Nenhum endereço salvo ainda. No checkout, marque “Salvar endereço para próximas compras”.
          </p>
        ) : (
          <ul className="mt-4 space-y-3">
            {addresses.map((address) => (
              <li
                key={address.id}
                className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-black/5 p-4"
              >
                <div className="min-w-0">
                  <p className="flex items-center gap-2 text-sm font-medium">
                    {address.street}, {address.street_number}
                    {address.is_default && (
                      <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-brand">
                        Padrão
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {address.complement ? `${address.complement} · ` : ""}
                    {address.district}, {address.city}
                    {address.cep ? ` · CEP ${address.cep}` : ""}
                  </p>
                  {address.phone && <p className="text-xs text-muted-foreground">Tel.: {address.phone}</p>}
                </div>
                <div className="flex items-center gap-2">
                  {!address.is_default && (
                    <button
                      type="button"
                      onClick={() => makeDefault(address)}
                      disabled={busyId === address.id}
                      className="inline-flex items-center gap-1.5 rounded-full border border-black/10 px-3 py-1.5 text-[11px] font-medium transition hover:border-brand/40 disabled:opacity-50"
                    >
                      <Star className="h-3 w-3" /> Tornar padrão
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => remove(address)}
                    disabled={busyId === address.id}
                    aria-label="Remover endereço"
                    className="grid h-8 w-8 place-items-center rounded-full border border-black/10 text-muted-foreground transition hover:border-destructive/40 hover:text-destructive disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Link
        to="/catalogo"
        className="mt-5 inline-flex rounded-full bg-brand px-5 py-3 text-sm font-semibold text-primary-foreground transition hover:bg-brand/90"
      >
        Continuar comprando
      </Link>
    </div>
  );
}