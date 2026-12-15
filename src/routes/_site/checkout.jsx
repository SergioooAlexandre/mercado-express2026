import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Banknote, CreditCard, Loader2, Lock, MapPin, QrCode, Store, Truck } from "lucide-react";
import ProductPhoto from "@/components/site/ProductPhoto";
import { useCart } from "@/lib/cart";
import { useSettings } from "@/lib/queries";
import { brl, priceOf } from "@/lib/format";
import { fetchCheckoutProviders, submitOrder } from "@/lib/order-client";
import { useAuth } from "@/lib/AuthContext";
import { loadDefaultAddress, saveDefaultAddress } from "@/lib/customer-address";

export const Route = createFileRoute("/_site/checkout")({
  head: () => ({ meta: [{ title: "Finalizar pedido — MERCADO EXPRESS" }] }),
  component: CheckoutPage,
});

const ADDRESS_KEY = "mercado-express-address-v1";

const EMPTY_FORM = {
  customer_name: "",
  customer_phone: "",
  customer_email: "",
  customer_cpf: "",
  address_type: "residencial",
  cep: "",
  street: "",
  street_number: "",
  complement: "",
  district: "",
  city: "São Paulo",
  reference: "",
  delivery_type: "entrega",
  delivery_window: "",
  notes: "",
  payment_method: "pix",
  payment_provider: "",
  needs_change: false,
  change_for: "",
  save_address: true,
};

function CheckoutPage() {
  const settings = useSettings();
  const navigate = useNavigate();
  const { items, subtotal, savings, clear, setQty, remove } = useCart();
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState("");
  const [providers, setProviders] = useState(null);
  const { user, isAuthenticated } = useAuth();

  // Provedores online habilitados no painel (Stripe e/ou Mercado Pago).
  useEffect(() => {
    let active = true;
    fetchCheckoutProviders()
      .then((data) => {
        if (!active) return;
        setProviders(data);
        setForm((prev) => {
          if (prev.payment_provider) return prev;
          if (data.stripe) return { ...prev, payment_provider: "stripe", payment_method: "pix" };
          if (data.mercadopago) return { ...prev, payment_provider: "mercadopago", payment_method: "pix" };
          return { ...prev, payment_provider: "na_entrega", payment_method: "dinheiro" };
        });
      })
      .catch(() => {
        if (!active) return;
        setProviders({ stripe: false, mercadopago: false });
        setForm((prev) =>
          prev.payment_provider
            ? prev
            : { ...prev, payment_provider: "na_entrega", payment_method: "dinheiro" },
        );
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(ADDRESS_KEY);
      if (raw) setForm((prev) => ({ ...prev, ...JSON.parse(raw) }));
    } catch {
      /* ignore */
    }
  }, []);

  // Cliente logado: completa o formulário com os dados salvos na conta.
  useEffect(() => {
    if (!isAuthenticated || !user) return;
    let cancelled = false;
    loadDefaultAddress().then((saved) => {
      if (cancelled) return;
      setForm((prev) => ({
        ...prev,
        customer_name: prev.customer_name || user.full_name || "",
        customer_email: prev.customer_email || user.email || "",
        customer_phone: prev.customer_phone || saved?.phone || "",
        cep: prev.cep || saved?.cep || "",
        street: prev.street || saved?.street || "",
        street_number: prev.street_number || saved?.street_number || "",
        complement: prev.complement || saved?.complement || "",
        district: prev.district || saved?.district || "",
        city: prev.city || saved?.city || "São Paulo",
        reference: prev.reference || saved?.reference || "",
      }));
    });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, user]);

  const set = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const fee = useMemo(() => {
    if (form.delivery_type === "retirada") return 0;
    if (settings.free_delivery_above_cents > 0 && subtotal >= settings.free_delivery_above_cents) return 0;
    const hood = (settings.neighborhoods || []).find((item) => item.name === form.district);
    return hood ? hood.fee_cents : settings.delivery_fee_cents;
  }, [form.delivery_type, form.district, subtotal, settings]);

  const total = subtotal + fee;
  const belowMinimum = subtotal < settings.min_order_cents;

  const validate = () => {
    const next = {};
    if (form.customer_name.trim().length < 3) next.customer_name = "Informe seu nome completo.";
    if (form.customer_phone.replace(/\D/g, "").length < 10) next.customer_phone = "Informe um telefone válido com DDD.";
    if (form.delivery_type === "entrega") {
      if (!form.cep.replace(/\D/g, "")) next.cep = "Informe o CEP.";
      if (!form.street.trim()) next.street = "Informe a rua.";
      if (!form.street_number.trim()) next.street_number = "Informe o número.";
      if (!form.district) next.district = "Selecione o bairro.";
      if (!form.city.trim()) next.city = "Informe a cidade.";
    }
    if (form.payment_method === "dinheiro" && form.needs_change && !form.change_for) {
      next.change_for = "Informe para quanto precisa de troco.";
    }
    if (form.payment_method === "pix" && form.customer_cpf.replace(/\D/g, "").length !== 11) {
      next.customer_cpf = "O CPF é obrigatório para pagar com Pix.";
    }
    const online = form.payment_provider === "stripe" || form.payment_provider === "mercadopago";
    if (form.payment_method === "pix" && !online) {
      next.payment_method = "Escolha um meio de pagamento online para pagar com Pix.";
    }
    if (online && !providers?.[form.payment_provider]) {
      next.payment_method = "Este meio de pagamento não está disponível no momento.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setServerError("");
    if (items.length === 0) {
      setServerError("Seu carrinho está vazio.");
      return;
    }
    if (!validate()) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    setSubmitting(true);
    try {
      const order = await submitOrder({
        customer_name: form.customer_name.trim(),
        customer_phone: form.customer_phone.replace(/\D/g, ""),
        customer_email: form.customer_email.trim() || null,
        customer_cpf: form.customer_cpf.replace(/\D/g, "") || null,
        address_type: form.address_type,
        cep: form.cep,
        street: form.street,
        street_number: form.street_number,
        complement: form.complement,
        district: form.district,
        city: form.city,
        reference: form.reference,
        delivery_type: form.delivery_type,
        delivery_window: form.delivery_window,
        notes: form.notes,
        payment_method: form.payment_method,
        payment_provider: form.payment_provider || "na_entrega",
        needs_change: form.needs_change,
        change_for_cents: form.change_for ? Math.round(Number(form.change_for) * 100) : 0,
        items: items.map((item) => ({ product_id: item.id, quantity: item.qty })),
      });
      if (form.save_address) {
        try {
          window.localStorage.setItem(
            ADDRESS_KEY,
            JSON.stringify({
              customer_name: form.customer_name,
              customer_phone: form.customer_phone,
              customer_email: form.customer_email,
              cep: form.cep,
              street: form.street,
              street_number: form.street_number,
              complement: form.complement,
              district: form.district,
              city: form.city,
              reference: form.reference,
              address_type: form.address_type,
            }),
          );
        } catch {
          /* ignore */
        }
      }
      if (isAuthenticated && form.save_address && form.delivery_type === "entrega") {
        await saveDefaultAddress(form).catch(() => {});
      }
      clear();
      navigate({ to: "/pedido/$orderNumber", params: { orderNumber: order.order_number } });
    } catch (error) {
      setServerError(error.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (items.length === 0 && !submitting) {
    return (
      <div className="mx-container flex flex-col items-center gap-3 py-24 text-center">
        <h1 className="font-heading text-2xl font-semibold">Seu carrinho está vazio</h1>
        <p className="max-w-sm text-sm text-muted-foreground">
          Adicione produtos ao carrinho para finalizar um pedido.
        </p>
        <Link to="/catalogo" className="mt-2 rounded-full bg-brand px-5 py-2.5 text-sm font-medium text-primary-foreground">
          Ver produtos
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="mx-container py-8">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Lock className="h-3.5 w-3.5" /> Ambiente seguro · seus dados são usados apenas para este pedido
      </div>
      <h1 className="mt-2 font-heading text-3xl font-semibold tracking-tight">Finalizar pedido</h1>

      {serverError && (
        <p className="mt-4 rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">{serverError}</p>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.5fr_1fr] lg:gap-10">
        <div className="space-y-6">
          <section className="rounded-2xl border border-black/5 bg-white p-5">
            <h2 className="font-heading text-lg font-semibold">1. Seus dados</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field label="Nome completo" error={errors.customer_name} className="sm:col-span-2">
                <input
                  value={form.customer_name}
                  onChange={(event) => set("customer_name", event.target.value)}
                  className={inputClass(errors.customer_name)}
                  placeholder="Como devemos chamar você?"
                />
              </Field>
              <Field label="Telefone / WhatsApp" error={errors.customer_phone}>
                <input
                  value={form.customer_phone}
                  onChange={(event) => set("customer_phone", event.target.value)}
                  className={inputClass(errors.customer_phone)}
                  placeholder="(11) 99999-9999"
                  inputMode="tel"
                />
              </Field>
              <Field label="E-mail (opcional)">
                <input
                  value={form.customer_email}
                  onChange={(event) => set("customer_email", event.target.value)}
                  className={inputClass()}
                  placeholder="voce@email.com"
                  type="email"
                />
              </Field>
              <Field
                label={form.payment_method === "pix" ? "CPF (obrigatório para Pix)" : "CPF (opcional)"}
                error={errors.customer_cpf}
              >
                <input
                  value={form.customer_cpf}
                  onChange={(event) => set("customer_cpf", event.target.value)}
                  className={inputClass(errors.customer_cpf)}
                  placeholder="000.000.000-00"
                  inputMode="numeric"
                />
              </Field>
            </div>
          </section>

          <section className="rounded-2xl border border-black/5 bg-white p-5">
            <h2 className="font-heading text-lg font-semibold">2. Como quer receber?</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <OptionCard
                active={form.delivery_type === "entrega"}
                onClick={() => set("delivery_type", "entrega")}
                icon={Truck}
                title="Entrega em domicílio"
                description={`Em ${settings.delivery_estimate} · a partir de ${brl(settings.delivery_fee_cents)}`}
              />
              <OptionCard
                active={form.delivery_type === "retirada"}
                onClick={() => set("delivery_type", "retirada")}
                icon={Store}
                title="Retirar na loja"
                description={settings.address}
              />
            </div>

            {form.delivery_type === "entrega" ? (
              <div className="mt-5 grid gap-4 sm:grid-cols-6">
                <Field label="CEP" error={errors.cep} className="sm:col-span-2">
                  <input
                    value={form.cep}
                    onChange={(event) => set("cep", event.target.value)}
                    className={inputClass(errors.cep)}
                    placeholder="00000-000"
                    inputMode="numeric"
                  />
                </Field>
                <Field label="Rua" error={errors.street} className="sm:col-span-4">
                  <input
                    value={form.street}
                    onChange={(event) => set("street", event.target.value)}
                    className={inputClass(errors.street)}
                    placeholder="Rua, avenida..."
                  />
                </Field>
                <Field label="Número" error={errors.street_number} className="sm:col-span-2">
                  <input
                    value={form.street_number}
                    onChange={(event) => set("street_number", event.target.value)}
                    className={inputClass(errors.street_number)}
                    placeholder="123"
                  />
                </Field>
                <Field label="Complemento" className="sm:col-span-4">
                  <input
                    value={form.complement}
                    onChange={(event) => set("complement", event.target.value)}
                    className={inputClass()}
                    placeholder="Apto, bloco, fundos"
                  />
                </Field>
                <Field label="Bairro" error={errors.district} className="sm:col-span-3">
                  <select
                    value={form.district}
                    onChange={(event) => set("district", event.target.value)}
                    className={inputClass(errors.district)}
                  >
                    <option value="">Selecione o bairro</option>
                    {(settings.neighborhoods || []).map((hood) => (
                      <option key={hood.name} value={hood.name}>
                        {hood.name} — {brl(hood.fee_cents)}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Cidade" error={errors.city} className="sm:col-span-3">
                  <input
                    value={form.city}
                    onChange={(event) => set("city", event.target.value)}
                    className={inputClass(errors.city)}
                  />
                </Field>
                <Field label="Ponto de referência" className="sm:col-span-3">
                  <input
                    value={form.reference}
                    onChange={(event) => set("reference", event.target.value)}
                    className={inputClass()}
                    placeholder="Portão azul, próximo à padaria..."
                  />
                </Field>
                <Field label="Tipo de endereço" className="sm:col-span-3">
                  <select
                    value={form.address_type}
                    onChange={(event) => set("address_type", event.target.value)}
                    className={inputClass()}
                  >
                    <option value="residencial">Residencial</option>
                    <option value="comercial">Comercial</option>
                    <option value="outro">Outro</option>
                  </select>
                </Field>
                <Field label="Período de entrega" className="sm:col-span-6">
                  <select
                    value={form.delivery_window}
                    onChange={(event) => set("delivery_window", event.target.value)}
                    className={inputClass()}
                  >
                    <option value="">O quanto antes</option>
                    <option value="Manhã (8h às 12h)">Manhã (8h às 12h)</option>
                    <option value="Tarde (12h às 18h)">Tarde (12h às 18h)</option>
                    <option value="Noite (18h às 21h)">Noite (18h às 21h)</option>
                  </select>
                </Field>
                <Field label="Observações para o entregador" className="sm:col-span-6">
                  <textarea
                    value={form.notes}
                    onChange={(event) => set("notes", event.target.value)}
                    rows={2}
                    className={inputClass()}
                    placeholder="Ex.: tocar o interfone 32, deixar na portaria..."
                  />
                </Field>
                <label className="flex items-center gap-2 text-sm sm:col-span-6">
                  <input
                    type="checkbox"
                    checked={form.save_address}
                    onChange={(event) => set("save_address", event.target.checked)}
                    className="h-4 w-4 rounded border-black/20 accent-[#0F4C36]"
                  />
                  Salvar endereço para próximas compras
                </label>
              </div>
            ) : (
              <div className="mt-5 flex gap-3 rounded-2xl bg-cream p-4 text-sm">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                <div>
                  <p className="font-medium">Retirada na loja</p>
                  <p className="text-muted-foreground">{settings.address}</p>
                  <p className="text-muted-foreground">{settings.hours}</p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Você receberá uma mensagem quando o pedido estiver pronto para retirada.
                  </p>
                </div>
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-black/5 bg-white p-5">
            <h2 className="font-heading text-lg font-semibold">3. Forma de pagamento</h2>
            <div className="mt-4 space-y-3">
              {providers?.stripe && settings.pix_enabled && (
                <OptionCard
                  active={form.payment_provider === "stripe" && form.payment_method === "pix"}
                  onClick={() => {
                    set("payment_provider", "stripe");
                    set("payment_method", "pix");
                  }}
                  icon={QrCode}
                  title="Pix com Stripe"
                  description="Aprovação imediata. Geramos o QR Code após confirmar o pedido."
                  horizontal
                />
              )}
              {providers?.mercadopago && settings.pix_enabled && (
                <OptionCard
                  active={form.payment_provider === "mercadopago" && form.payment_method === "pix"}
                  onClick={() => {
                    set("payment_provider", "mercadopago");
                    set("payment_method", "pix");
                  }}
                  icon={QrCode}
                  title="Pix com Mercado Pago"
                  description="QR Code e código copia e cola do Mercado Pago, sem precisar de conta."
                  horizontal
                />
              )}
              {providers?.mercadopago && (
                <OptionCard
                  active={form.payment_provider === "mercadopago" && form.payment_method === "cartao"}
                  onClick={() => {
                    set("payment_provider", "mercadopago");
                    set("payment_method", "cartao");
                  }}
                  icon={CreditCard}
                  title="Cartão de crédito"
                  description="Pague agora pelo Mercado Pago, em até 12x, sem sair do site."
                  horizontal
                />
              )}
              {settings.card_on_delivery && (
                <OptionCard
                  active={form.payment_provider === "na_entrega" && form.payment_method === "cartao"}
                  onClick={() => {
                    set("payment_provider", "na_entrega");
                    set("payment_method", "cartao");
                  }}
                  icon={CreditCard}
                  title={form.delivery_type === "retirada" ? "Cartão na retirada" : "Cartão na entrega"}
                  description="O entregador leva a maquininha. O pedido é confirmado pelo WhatsApp."
                  horizontal
                />
              )}
              {settings.cash_on_delivery && (
                <OptionCard
                  active={form.payment_provider === "na_entrega" && form.payment_method === "dinheiro"}
                  onClick={() => {
                    set("payment_provider", "na_entrega");
                    set("payment_method", "dinheiro");
                  }}
                  icon={Banknote}
                  title={form.delivery_type === "retirada" ? "Dinheiro na retirada" : "Dinheiro na entrega"}
                  description="O pedido é confirmado pelo WhatsApp."
                  horizontal
                />
              )}
            </div>
            {errors.payment_method && (
              <p className="mt-2 text-[11px] text-destructive">{errors.payment_method}</p>
            )}

            {form.payment_method === "dinheiro" && (
              <div className="mt-4 rounded-xl bg-cream p-4">
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={form.needs_change}
                    onChange={(event) => set("needs_change", event.target.checked)}
                    className="h-4 w-4 rounded border-black/20 accent-[#0F4C36]"
                  />
                  Precisa de troco?
                </label>
                {form.needs_change && (
                  <div className="mt-3 max-w-[220px]">
                    <Field label="Troco para quanto?" error={errors.change_for}>
                      <input
                        value={form.change_for}
                        onChange={(event) => set("change_for", event.target.value)}
                        className={inputClass(errors.change_for)}
                        placeholder="100,00"
                        inputMode="decimal"
                      />
                    </Field>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>

        <aside className="h-fit rounded-2xl border border-black/5 bg-white p-5 lg:sticky lg:top-32">
          <h2 className="font-heading text-lg font-semibold">Resumo</h2>
          <ul className="mt-4 max-h-64 space-y-3 overflow-y-auto pr-1">
            {items.map((item) => (
              <li key={item.id} className="flex gap-3">
                <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-black/5 bg-cream">
                  <ProductPhoto product={item} className="h-full w-full object-contain p-1" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-xs font-medium">{item.name}</p>
                  <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                    <button
                      type="button"
                      onClick={() => setQty(item.id, item.qty - (item.step || 1))}
                      className="grid h-5 w-5 place-items-center rounded-full border border-black/10"
                      aria-label="Diminuir"
                    >
                      -
                    </button>
                    <span>{item.qty}</span>
                    <button
                      type="button"
                      onClick={() => setQty(item.id, item.qty + (item.step || 1))}
                      className="grid h-5 w-5 place-items-center rounded-full border border-black/10"
                      aria-label="Aumentar"
                    >
                      +
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(item.id)}
                      className="ml-auto text-[11px] underline-offset-2 hover:underline"
                    >
                      remover
                    </button>
                  </div>
                </div>
                <span className="text-xs font-semibold">{brl(priceOf(item) * item.qty)}</span>
              </li>
            ))}
          </ul>

          <dl className="mt-4 space-y-2 border-t border-black/5 pt-4 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Subtotal</dt>
              <dd>{brl(subtotal)}</dd>
            </div>
            {savings > 0 && (
              <div className="flex justify-between text-brand">
                <dt>Descontos</dt>
                <dd>- {brl(savings)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-muted-foreground">
                {form.delivery_type === "retirada" ? "Retirada" : "Taxa de entrega"}
              </dt>
              <dd>{fee === 0 ? "Grátis" : brl(fee)}</dd>
            </div>
          </dl>

          <div className="mt-4 flex items-baseline justify-between border-t border-black/5 pt-4">
            <span className="text-sm text-muted-foreground">Total</span>
            <span className="font-heading text-2xl font-semibold">{brl(total)}</span>
          </div>

          {belowMinimum && (
            <p className="mt-3 rounded-xl bg-clay-soft px-3 py-2 text-xs text-clay">
              Pedido mínimo de {brl(settings.min_order_cents)}. Faltam {brl(settings.min_order_cents - subtotal)}.
            </p>
          )}

          <button
            type="submit"
            disabled={submitting || belowMinimum}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-brand py-3.5 text-sm font-semibold text-primary-foreground transition hover:bg-brand/90 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {submitting ? "Enviando pedido..." : "Confirmar pedido"}
          </button>
          <p className="mt-3 text-center text-[11px] leading-relaxed text-muted-foreground">
            Ao confirmar, seu pedido é registrado e você recebe o número para acompanhar.
          </p>
        </aside>
      </div>
    </form>
  );
}

const inputClass = (error) =>
  `h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15 ${
    error ? "border-destructive" : "border-black/10"
  }`;

function Field({ label, error, children, className = "" }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-xs font-medium text-muted-foreground">{label}</span>
      {children}
      {error && <span className="mt-1 block text-[11px] text-destructive">{error}</span>}
    </label>
  );
}

function OptionCard({ active, onClick, icon: Icon, title, description, horizontal }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full gap-3 rounded-2xl border p-4 text-left transition ${
        active ? "border-brand bg-brand-soft/60 ring-1 ring-brand/20" : "border-black/10 hover:border-brand/40"
      } ${horizontal ? "" : "flex-col"}`}
    >
      <span
        className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${
          active ? "bg-brand text-primary-foreground" : "bg-cream text-brand"
        }`}
      >
        <Icon className="h-4 w-4" />
      </span>
      <span>
        <span className="block text-sm font-semibold">{title}</span>
        <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{description}</span>
      </span>
    </button>
  );
}