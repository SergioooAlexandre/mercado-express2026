import { useEffect, useRef, useState } from "react";
import { AlertTriangle, CreditCard, Loader2, Lock } from "lucide-react";
import { brl } from "@/lib/format";
import { fetchCheckoutProviders, payOrderWithCard } from "@/lib/order-client";

const INSTALLMENTS = [1, 2, 3, 4, 5, 6, 10, 12];

const loadSdk = () =>
  new Promise((resolve, reject) => {
    if (typeof window === "undefined") return reject(new Error("Indisponível."));
    if (window.MercadoPago) return resolve(window.MercadoPago);
    const existing = document.getElementById("mp-sdk");
    if (existing) {
      existing.addEventListener("load", () => resolve(window.MercadoPago));
      existing.addEventListener("error", () => reject(new Error("Falha ao carregar o Mercado Pago.")));
      return;
    }
    const script = document.createElement("script");
    script.id = "mp-sdk";
    script.src = "https://sdk.mercadopago.com/js/v2";
    script.async = true;
    script.onload = () => resolve(window.MercadoPago);
    script.onerror = () => reject(new Error("Falha ao carregar o Mercado Pago."));
    document.body.appendChild(script);
  });

const onlyDigits = (value) => String(value || "").replace(/\D/g, "");

// Cartão de crédito do Mercado Pago: o número do cartão nunca passa pelo nosso backend,
// apenas o token gerado no navegador com a chave pública.
export default function MpCardPayment({ order, onPaid }) {
  const [publicKey, setPublicKey] = useState("");
  const [ready, setReady] = useState(false);
  const [sdkError, setSdkError] = useState("");
  const [form, setForm] = useState({
    number: "",
    name: "",
    expiry: "",
    cvv: "",
    cpf: "",
    installments: 1,
  });
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const mpRef = useRef(null);

  useEffect(() => {
    let active = true;
    fetchCheckoutProviders()
      .then((data) => {
        if (active) setPublicKey(data.mp_public_key || "");
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!publicKey) return;
    let active = true;
    loadSdk()
      .then((MP) => {
        if (!active) return;
        mpRef.current = new MP(publicKey, { locale: "pt-BR" });
        setReady(true);
      })
      .catch((loadError) => {
        if (active) setSdkError(loadError.message);
      });
    return () => {
      active = false;
    };
  }, [publicKey]);

  const set = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setStatus("");

    if (!mpRef.current) {
      setError("Pagamento com cartão indisponível no momento.");
      return;
    }

    const digits = onlyDigits(form.number);
    const [month, year] = String(form.expiry).split("/");
    if (digits.length < 13) return setError("Número do cartão incompleto.");
    if (form.name.trim().length < 3) return setError("Informe o nome impresso no cartão.");
    if (!month || !year) return setError("Informe a validade no formato MM/AA.");
    if (onlyDigits(form.cvv).length < 3) return setError("Código de segurança inválido.");

    setBusy(true);
    try {
      const token = await mpRef.current.createCardToken({
        cardNumber: digits,
        cardholderName: form.name.trim(),
        cardExpirationMonth: String(month).padStart(2, "0"),
        cardExpirationYear: year.length === 2 ? `20${year}` : String(year),
        securityCode: onlyDigits(form.cvv),
        ...(onlyDigits(form.cpf).length === 11
          ? { identificationType: "CPF", identificationNumber: onlyDigits(form.cpf) }
          : {}),
      });

      const result = await payOrderWithCard({
        order_number: order.order_number,
        token: token.id,
        payment_method_id: token.payment_method_id,
        issuer_id: token.issuer?.id,
        installments: form.installments,
      });

      if (result.status === "approved") {
        onPaid?.();
        return;
      }
      if (result.status === "in_process") {
        setStatus("Pagamento em análise pelo Mercado Pago. A confirmação é automática.");
        return;
      }
      setError(result.status_detail || "Pagamento não autorizado. Tente outro cartão.");
    } catch (cardError) {
      setError(cardError?.message || "Não foi possível processar o cartão.");
    } finally {
      setBusy(false);
    }
  };

  if (!publicKey || sdkError) {
    return (
      <div className="mt-6 flex items-start gap-3 rounded-2xl border border-black/5 bg-cream/60 p-4 text-sm text-muted-foreground">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-clay" />
        <p>
          Pagamento com cartão indisponível: a conta Mercado Pago ainda não foi conectada ao painel.
          {sdkError ? ` (${sdkError})` : ""}
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="mt-6 rounded-2xl border border-black/5 bg-cream/60 p-5">
      <h2 className="flex items-center gap-2 font-heading text-lg font-semibold">
        <CreditCard className="h-4 w-4 text-brand" /> Pague com cartão de crédito
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Valor de {brl(order.total_cents)}. Processado pelo Mercado Pago, sem sair do site.
      </p>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="block sm:col-span-2">
          <span className="mb-1 block text-xs font-medium text-muted-foreground">Número do cartão</span>
          <input
            value={form.number}
            onChange={(event) => set("number", event.target.value)}
            inputMode="numeric"
            autoComplete="cc-number"
            placeholder="0000 0000 0000 0000"
            className="h-11 w-full rounded-xl border border-black/10 bg-white px-3 text-sm outline-none focus:border-brand"
          />
        </label>
        <label className="block sm:col-span-2">
          <span className="mb-1 block text-xs font-medium text-muted-foreground">Nome impresso no cartão</span>
          <input
            value={form.name}
            onChange={(event) => set("name", event.target.value)}
            autoComplete="cc-name"
            placeholder="Como está no cartão"
            className="h-11 w-full rounded-xl border border-black/10 bg-white px-3 text-sm uppercase outline-none focus:border-brand"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-muted-foreground">Validade</span>
          <input
            value={form.expiry}
            onChange={(event) => set("expiry", event.target.value)}
            placeholder="MM/AA"
            inputMode="numeric"
            autoComplete="cc-exp"
            className="h-11 w-full rounded-xl border border-black/10 bg-white px-3 text-sm outline-none focus:border-brand"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-muted-foreground">Código de segurança</span>
          <input
            value={form.cvv}
            onChange={(event) => set("cvv", event.target.value)}
            placeholder="CVV"
            inputMode="numeric"
            autoComplete="cc-csc"
            className="h-11 w-full rounded-xl border border-black/10 bg-white px-3 text-sm outline-none focus:border-brand"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-muted-foreground">CPF do titular</span>
          <input
            value={form.cpf}
            onChange={(event) => set("cpf", event.target.value)}
            placeholder="000.000.000-00"
            inputMode="numeric"
            className="h-11 w-full rounded-xl border border-black/10 bg-white px-3 text-sm outline-none focus:border-brand"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-muted-foreground">Parcelas</span>
          <select
            value={form.installments}
            onChange={(event) => set("installments", Number(event.target.value))}
            className="h-11 w-full rounded-xl border border-black/10 bg-white px-3 text-sm outline-none focus:border-brand"
          >
            {INSTALLMENTS.map((count) => (
              <option key={count} value={count}>
                {count}x de {brl(Math.floor(order.total_cents / count))}
              </option>
            ))}
          </select>
        </label>
      </div>

      {error && (
        <p className="mt-3 rounded-xl bg-destructive/10 px-3 py-2 text-xs text-destructive">{error}</p>
      )}
      {status && <p className="mt-3 rounded-xl bg-brand-soft px-3 py-2 text-xs text-brand">{status}</p>}

      <button
        type="submit"
        disabled={busy || !ready}
        className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-brand py-3 text-sm font-semibold text-primary-foreground disabled:opacity-60 sm:w-auto sm:px-6"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-3.5 w-3.5" />}
        {busy ? "Processando..." : `Pagar ${brl(order.total_cents)}`}
      </button>
      <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
        Os dados do cartão são tokenizados pelo Mercado Pago no seu navegador. Nada é armazenado aqui.
      </p>
    </form>
  );
}