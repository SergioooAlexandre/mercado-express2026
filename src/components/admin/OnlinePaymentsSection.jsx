import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, CreditCard, Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { getAdminToken } from "@/lib/admin-db";

const STATUS_STYLE = {
  nao_configurado: { label: "Não configurado", className: "bg-amber-50 text-amber-700" },
  configurado: { label: "Configurado", className: "bg-blue-50 text-blue-700" },
  conectado: { label: "Conectado", className: "bg-emerald-50 text-emerald-700" },
  erro: { label: "Erro", className: "bg-rose-50 text-rose-700" },
};

const call = async (path, options = {}) => {
  const response = await fetch(path, {
    ...options,
    headers: { "content-type": "application/json", "x-admin-token": getAdminToken() },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Não foi possível concluir a operação.");
  return data;
};

const when = (value) =>
  value ? new Date(value).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }) : "—";

// CONFIGURAÇÕES > PAGAMENTOS ONLINE — dois provedores independentes.
export default function OnlinePaymentsSection() {
  const [providers, setProviders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");

  const load = async () => {
    const data = await call("/api/checkout/config");
    setProviders(data.providers || []);
  };

  useEffect(() => {
    let active = true;
    load()
      .catch((error) => toast.error(error.message))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const update = async (provider, patch, message) => {
    setBusy(provider);
    try {
      await call("/api/checkout/config", {
        method: "POST",
        body: JSON.stringify({ provider, ...patch }),
      });
      await load();
      if (message) toast.success(message);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setBusy("");
    }
  };

  const test = async (provider) => {
    setBusy(provider);
    try {
      const result = await call("/api/checkout/config/test", {
        method: "POST",
        body: JSON.stringify({ provider }),
      });
      if (result.ok) toast.success("Conexão confirmada");
      else toast.error(result.error || "Não foi possível conectar.");
      await load();
    } catch (error) {
      toast.error(error.message);
      await load().catch(() => {});
    } finally {
      setBusy("");
    }
  };

  if (loading) {
    return (
      <section className="mt-4 rounded-2xl border border-black/5 bg-white p-5">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Carregando provedores...
        </div>
      </section>
    );
  }

  return (
    <section className="mt-4 rounded-2xl border border-black/5 bg-white p-5">
      <div className="flex items-center gap-2">
        <CreditCard className="h-4 w-4 text-[#0F4C36]" />
        <h2 className="font-heading text-base font-semibold">Pagamentos online</h2>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        Provedores independentes. O que estiver desativado não aparece no checkout.
      </p>

      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        {providers.map((provider) => {
          const status = STATUS_STYLE[provider.status] || STATUS_STYLE.nao_configurado;
          const working = busy === provider.provider;
          return (
            <div key={provider.provider} className="rounded-2xl border border-black/5 p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-heading text-sm font-semibold">{provider.display_name}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {provider.methods.includes("cartao") ? "Pix e cartão de crédito" : "Pix"}
                  </p>
                </div>
                <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide ${status.className}`}>
                  {status.label}
                </span>
              </div>

              <div className="mt-3 grid gap-2 text-xs">
                <label className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Ambiente</span>
                  <select
                    value={provider.environment}
                    onChange={(event) =>
                      update(provider.provider, { enabled: provider.enabled, environment: event.target.value })
                    }
                    className="rounded-lg border border-black/10 bg-white px-2 py-1.5 text-xs outline-none"
                  >
                    <option value="teste">Testes</option>
                    <option value="producao">Produção</option>
                  </select>
                </label>
                <p className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Conta conectada</span>
                  <span className="truncate font-medium">{provider.account_name || "—"}</span>
                </p>
                <p className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Credenciais</span>
                  <span className="flex items-center gap-1 font-medium">
                    {provider.credentials.access ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                    )}
                    {provider.credentials.access ? "presentes" : "vazias"}
                  </span>
                </p>
                <p className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Último teste</span>
                  <span className="truncate font-medium">{when(provider.last_test_at)}</span>
                </p>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    update(
                      provider.provider,
                      { enabled: !provider.enabled, environment: provider.environment },
                      provider.enabled ? "Provedor desativado" : "Provedor ativado",
                    )
                  }
                  disabled={working}
                  className={`rounded-full px-4 py-2 text-xs font-semibold ${
                    provider.enabled
                      ? "border border-rose-200 text-rose-600"
                      : "bg-[#0F4C36] text-white"
                  } disabled:opacity-60`}
                >
                  {working ? "..." : provider.enabled ? "Desativar" : "Ativar"}
                </button>
                <button
                  type="button"
                  onClick={() => test(provider.provider)}
                  disabled={working}
                  className="inline-flex items-center gap-2 rounded-full border border-black/10 px-4 py-2 text-xs font-semibold disabled:opacity-60"
                >
                  {working ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                  Testar conexão
                </button>
              </div>

              {provider.last_test_result && (
                <p className="mt-2 text-[11px] text-muted-foreground">{provider.last_test_result}</p>
              )}
            </div>
          );
        })}
      </div>

      <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
        As credenciais ficam nos segredos do app e nunca são exibidas. O Mercado Pago usa as mesmas
        chaves da conta empresarial, em um contexto separado do Point do PDV.
      </p>
    </section>
  );
}