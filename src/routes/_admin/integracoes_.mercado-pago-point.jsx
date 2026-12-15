import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  CreditCard,
  KeyRound,
  Loader2,
  PlugZap,
  RefreshCw,
  Save,
  Store,
  Unplug,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { brl } from "@/lib/format";
import {
  STATUS_LABEL,
  activateTerminal,
  disconnectProvider,
  getIntegrationState,
  getOauthUrl,
  listOrders,
  refundCharge,
  saveIntegrationConfig,
  setupStore,
  syncProvider,
  testConnection,
} from "@/lib/payments-client";

export const Route = createFileRoute("/_admin/integracoes_/mercado-pago-point")({
  validateSearch: (search) => ({
    oauth: typeof search.oauth === "string" ? search.oauth : undefined,
  }),
  head: () => ({ meta: [{ title: "Mercado Pago Point — MERCADO EXPRESS" }] }),
  component: MercadoPagoPointPage,
});

const field =
  "w-full rounded-xl border border-black/10 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#0F4C36]";

const STATUS_STYLE = {
  nao_configurado: { label: "Não configurado", className: "bg-amber-50 text-amber-700", icon: AlertTriangle },
  configurado: { label: "Configurado", className: "bg-blue-50 text-blue-700", icon: PlugZap },
  conectado: { label: "Conectado", className: "bg-emerald-50 text-emerald-700", icon: CheckCircle2 },
  erro: { label: "Erro", className: "bg-rose-50 text-rose-700", icon: XCircle },
};

const when = (value) =>
  value
    ? new Date(value).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })
    : "—";

const METHOD_LABEL = {
  credito: "Crédito",
  debito: "Débito",
  credito_parcelado: "Crédito parcelado",
  pix: "Pix",
};

function MercadoPagoPointPage() {
  const { oauth } = Route.useSearch();
  const [state, setState] = useState(null);
  const [orders, setOrders] = useState([]);
  const [form, setForm] = useState({
    environment: "teste",
    application_id: "",
    application_name: "",
    store_name: "",
    pos_name: "",
  });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");

  const refresh = async () => {
    const data = await getIntegrationState();
    setState(data);
    setForm((prev) => ({
      ...prev,
      environment: data.environment || "teste",
      application_id: data.config?.application_id || "",
      application_name: data.config?.application_name || "",
      store_name: data.config?.store_name || prev.store_name,
      pos_name: data.config?.pos_name || prev.pos_name,
    }));
    const list = await listOrders().catch(() => ({ orders: [] }));
    setOrders(list.orders || []);
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        await refresh();
      } catch (error) {
        if (active) toast.error(error.message || "Não foi possível carregar a integração.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (oauth === "ok") toast.success("Conta do Mercado Pago autorizada");
    if (oauth === "erro") toast.error("Autorização do Mercado Pago não concluída");
  }, [oauth]);

  const run = async (key, action, success) => {
    setBusy(key);
    try {
      await action();
      await refresh();
      if (success) toast.success(success);
    } catch (error) {
      toast.error(error.message || "Não foi possível concluir.");
    } finally {
      setBusy("");
    }
  };

  const connectOauth = async () => {
    setBusy("oauth");
    try {
      const { url } = await getOauthUrl();
      window.location.href = url;
    } catch (error) {
      toast.error(error.message || "Fluxo OAuth indisponível.");
      setBusy("");
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-sm text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Carregando integração...
      </div>
    );
  }

  const config = state?.config || {};
  const credentials = state?.credentials || {};
  const terminals = state?.terminals || [];
  const activeTerminal = state?.activeTerminal;
  const status = STATUS_STYLE[config.status] || STATUS_STYLE.nao_configurado;
  const StatusIcon = status.icon;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Link to="/integracoes" className="inline-flex items-center gap-1 hover:text-foreground">
          <ChevronLeft className="h-3.5 w-3.5" /> Integrações
        </Link>
        <span>/</span>
        <span className="font-medium text-foreground">Mercado Pago Point</span>
      </div>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-semibold tracking-tight">Mercado Pago Point</h1>
          <p className="text-sm text-muted-foreground">
            Estrutura pronta para conectar maquininha, Pix e conciliação de pagamentos.
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${status.className}`}
        >
          <StatusIcon className="h-3.5 w-3.5" /> {status.label}
        </span>
      </div>

      <section className="rounded-2xl border border-black/5 bg-white p-5">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={connectOauth}
            disabled={busy === "oauth"}
            className="inline-flex items-center gap-2 rounded-full bg-[#0F4C36] px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-60"
          >
            {busy === "oauth" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <PlugZap className="h-3.5 w-3.5" />}
            Conectar Mercado Pago
          </button>
          <button
            type="button"
            onClick={() => run("test", testConnection, "Conexão testada")}
            disabled={busy === "test"}
            className="inline-flex items-center gap-2 rounded-full border border-black/10 px-4 py-2.5 text-xs font-semibold"
          >
            {busy === "test" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            Testar conexão
          </button>
          <button
            type="button"
            onClick={() => run("sync", syncProvider, "Terminais sincronizados")}
            disabled={busy === "sync"}
            className="inline-flex items-center gap-2 rounded-full border border-black/10 px-4 py-2.5 text-xs font-semibold"
          >
            {busy === "sync" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            Sincronizar terminais
          </button>
          <button
            type="button"
            onClick={() => run("disconnect", disconnectProvider, "Integração desconectada")}
            disabled={busy === "disconnect"}
            className="inline-flex items-center gap-2 rounded-full border border-rose-200 px-4 py-2.5 text-xs font-semibold text-rose-600"
          >
            {busy === "disconnect" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Unplug className="h-3.5 w-3.5" />}
            Desconectar
          </button>
        </div>

        <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
          {state?.ready
            ? "Integração pronta para cobrar na maquininha."
            : "Nenhuma cobrança será criada até a integração estar conectada e um terminal estar em modo PDV."}
        </p>

        <div className="mt-4 grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
          <Info label="Ambiente" value={state?.environment === "producao" ? "Produção" : "Testes"} />
          <Info label="Conta conectada" value={config.account_name || config.account_id || "—"} />
          <Info label="Identificação da aplicação" value={config.application_id || "—"} />
          <Info label="Identificação da loja" value={config.store_id || "—"} />
          <Info label="Identificação do caixa" value={config.pos_id || "—"} />
          <Info label="Terminal associado" value={activeTerminal?.label || activeTerminal?.device_id || "—"} />
          <Info label="Número de série" value={activeTerminal?.serial_number || "—"} />
          <Info label="Modo de operação" value={activeTerminal?.operating_mode || "—"} />
          <Info label="Status de conexão" value={STATUS_LABEL[config.status] || status.label} />
          <Info label="Última sincronização" value={when(config.last_sync_at)} />
          <Info label="Último teste" value={when(config.last_test_at)} />
          <Info label="Resultado do teste" value={config.last_test_result || "—"} />
        </div>
      </section>

      <section className="rounded-2xl border border-black/5 bg-white p-5">
        <div className="flex items-center gap-2">
          <Store className="h-4 w-4 text-[#0F4C36]" />
          <h2 className="font-heading text-base font-semibold">Loja, caixa e ambiente</h2>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-muted-foreground">Ambiente</span>
            <select
              value={form.environment}
              onChange={(event) => setForm((prev) => ({ ...prev, environment: event.target.value }))}
              className={field}
            >
              <option value="teste">Testes</option>
              <option value="producao">Produção</option>
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-muted-foreground">ID da aplicação</span>
            <input
              value={form.application_id}
              onChange={(event) => setForm((prev) => ({ ...prev, application_id: event.target.value }))}
              placeholder="Client ID do Mercado Pago"
              className={field}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-muted-foreground">Nome da aplicação</span>
            <input
              value={form.application_name}
              onChange={(event) => setForm((prev) => ({ ...prev, application_name: event.target.value }))}
              placeholder="Mercado Express PDV"
              className={field}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-muted-foreground">Nome da loja</span>
            <input
              value={form.store_name}
              onChange={(event) => setForm((prev) => ({ ...prev, store_name: event.target.value }))}
              className={field}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-muted-foreground">Nome do caixa</span>
            <input
              value={form.pos_name}
              onChange={(event) => setForm((prev) => ({ ...prev, pos_name: event.target.value }))}
              className={field}
            />
          </label>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => run("save", () => saveIntegrationConfig(form), "Configuração salva")}
            disabled={busy === "save"}
            className="inline-flex items-center gap-2 rounded-full bg-[#0F4C36] px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-60"
          >
            {busy === "save" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            Salvar configuração
          </button>
          <button
            type="button"
            onClick={() =>
              run(
                "store",
                () => setupStore({ store_name: form.store_name, pos_name: form.pos_name }),
                "Loja e caixa criados no Mercado Pago",
              )
            }
            disabled={busy === "store"}
            className="inline-flex items-center gap-2 rounded-full border border-black/10 px-4 py-2.5 text-xs font-semibold"
          >
            {busy === "store" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Store className="h-3.5 w-3.5" />}
            Criar loja e caixa
          </button>
        </div>
      </section>

      <section className="rounded-2xl border border-black/5 bg-white p-5">
        <div className="flex items-center gap-2">
          <CreditCard className="h-4 w-4 text-[#0F4C36]" />
          <h2 className="font-heading text-base font-semibold">Terminais</h2>
        </div>

        <div className="mt-3 divide-y divide-black/5">
          {terminals.length === 0 && (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Nenhum terminal sincronizado. Vincule a maquininha à conta Mercado Pago e use
              Sincronizar terminais.
            </p>
          )}
          {terminals.map((terminal) => (
            <div key={terminal.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <p className="text-sm font-medium">{terminal.label || terminal.device_id}</p>
                <p className="text-[11px] text-muted-foreground">
                  {terminal.device_id} · série {terminal.serial_number || "—"} · {terminal.model || "—"} ·
                  modo {terminal.operating_mode} · {terminal.status}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {terminal.active && (
                  <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-emerald-700">
                    em uso
                  </span>
                )}
                <button
                  type="button"
                  onClick={() =>
                    run("terminal", () => activateTerminal(terminal.device_id, terminal.label), "Terminal associado ao caixa")
                  }
                  disabled={busy === "terminal"}
                  className="inline-flex items-center gap-2 rounded-full border border-black/10 px-4 py-2 text-xs font-semibold"
                >
                  {busy === "terminal" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <PlugZap className="h-3.5 w-3.5" />}
                  Usar neste caixa
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-black/5 bg-white p-5">
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-[#0F4C36]" />
          <h2 className="font-heading text-base font-semibold">Credenciais</h2>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Os campos ficam vazios até a configuração futura. Nada é exibido no navegador.
        </p>

        <div className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
          <Credential label="Access Token de testes (MP_ACCESS_TOKEN)" ok={credentials.teste} />
          <Credential label="Access Token de produção (MP_ACCESS_TOKEN_PRODUCAO)" ok={credentials.producao} />
          <Credential label="Client ID (MP_CLIENT_ID)" ok={credentials.client_id} />
          <Credential label="Client Secret (MP_CLIENT_SECRET)" ok={credentials.client_secret} />
          <Credential label="Segredo do webhook (MP_WEBHOOK_SECRET)" ok={credentials.webhook_secret} />
        </div>
      </section>

      <section className="rounded-2xl border border-black/5 bg-white p-5">
        <h2 className="font-heading text-base font-semibold">Histórico de transações</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Ordens criadas no PDV, com status oficial e conciliação.
        </p>

        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="text-[10px] uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="py-2 font-medium">Referência</th>
                <th className="py-2 font-medium">Método</th>
                <th className="py-2 font-medium">Valor</th>
                <th className="py-2 font-medium">Status</th>
                <th className="py-2 font-medium">Terminal</th>
                <th className="py-2 font-medium">Data</th>
                <th className="py-2 font-medium text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5">
              {orders.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-muted-foreground">
                    Nenhuma ordem registrada.
                  </td>
                </tr>
              )}
              {orders.map((order) => (
                <tr key={order.id}>
                  <td className="py-2 font-mono text-[11px]">{order.reference}</td>
                  <td className="py-2">{METHOD_LABEL[order.method] || order.method}</td>
                  <td className="py-2 tabular-nums">{brl(order.amount_cents)}</td>
                  <td className="py-2">{STATUS_LABEL[order.status] || order.status}</td>
                  <td className="py-2">{order.terminal_label || "—"}</td>
                  <td className="py-2 text-muted-foreground">{when(order.created_date)}</td>
                  <td className="py-2 text-right">
                    {order.status === "approved" && (
                      <button
                        type="button"
                        onClick={() => run("refund", () => refundCharge(order.reference), "Estorno solicitado")}
                        disabled={busy === "refund"}
                        className="inline-flex items-center gap-1 rounded-full border border-rose-200 px-3 py-1 text-[11px] font-semibold text-rose-600"
                      >
                        {busy === "refund" ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
                        Estornar
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-2xl border border-black/5 bg-white p-5 text-xs text-muted-foreground">
        <h2 className="font-heading text-base font-semibold text-foreground">Métodos preparados</h2>
        <p className="mt-1">
          Crédito, débito, crédito parcelado, Pix pelo terminal e QR Code. O Pix pelo terminal depende
          do modelo do equipamento; quando não for suportado, o PDV usa o Pix dinâmico na tela.
        </p>
      </section>
    </div>
  );
}

function Info({ label, value }) {
  return (
    <div className="rounded-xl bg-[#f7f5f1] px-3 py-2">
      <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-0.5 truncate text-sm font-medium">{value}</p>
    </div>
  );
}

function Credential({ label, ok }) {
  return (
    <p className="flex items-center gap-2 rounded-xl border border-black/5 px-3 py-2">
      {ok ? (
        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
      ) : (
        <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
      )}
      <span className="flex-1">{label}</span>
      <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
        {ok ? "presente" : "vazio"}
      </span>
    </p>
  );
}