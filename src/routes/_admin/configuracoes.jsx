import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Loader2, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { base44Admin as base44 } from "@/lib/admin-db";
import PasswordCard from "@/components/admin/PasswordCard";
import OnlinePaymentsSection from "@/components/admin/OnlinePaymentsSection";
import { centsToInput, getSettingsRecord, inputToCents, listOrders, pageItems } from "@/lib/admin-api";
import { DEFAULT_SETTINGS } from "@/lib/store-defaults";

export const Route = createFileRoute("/_admin/configuracoes")({
  head: () => ({ meta: [{ title: "Configurações — MERCADO EXPRESS" }] }),
  component: SettingsPage,
});

function SettingsPage() {
  const [record, setRecord] = useState(null);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getSettingsRecord()
      .then((settings) => {
        const merged = { ...DEFAULT_SETTINGS, ...(settings || {}) };
        setRecord(settings);
        setForm({
          ...merged,
          delivery_fee: centsToInput(merged.delivery_fee_cents),
          free_delivery: centsToInput(merged.free_delivery_above_cents),
          min_order: centsToInput(merged.min_order_cents),
          neighborhoods_text: (merged.neighborhoods || [])
            .map((hood) => `${hood.name};${centsToInput(hood.fee_cents)}`)
            .join("\n"),
        });
      })
      .finally(() => setLoading(false));
  }, []);

  const set = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const neighborhoods = form.neighborhoods_text
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [name, fee] = line.split(";");
          return { name: (name || "").trim(), fee_cents: inputToCents(fee || "0") };
        })
        .filter((hood) => hood.name);

      const payload = {
        store_name: form.store_name,
        tagline: form.tagline,
        about: form.about,
        whatsapp: form.whatsapp.replace(/\D/g, ""),
        phone_label: form.phone_label,
        email: form.email,
        address: form.address,
        cep: form.cep,
        hours: form.hours,
        delivery_estimate: form.delivery_estimate,
        delivery_fee_cents: inputToCents(form.delivery_fee),
        free_delivery_above_cents: inputToCents(form.free_delivery),
        min_order_cents: inputToCents(form.min_order),
        delivery_enabled: form.delivery_enabled,
        pickup_enabled: form.pickup_enabled,
        pix_enabled: form.pix_enabled,
        card_on_delivery: form.card_on_delivery,
        cash_on_delivery: form.cash_on_delivery,
        instagram: form.instagram,
        facebook: form.facebook,
        neighborhoods,
      };

      if (record) await base44.entities.StoreSettings.update(record.id, payload);
      else {
        const created = await base44.entities.StoreSettings.create(payload);
        setRecord(created);
      }
      toast.success("Configurações salvas");
    } catch (error) {
      toast.error(error.message || "Não foi possível salvar.");
    } finally {
      setSaving(false);
    }
  };

  const removeDemo = async () => {
    if (!window.confirm("Remover produtos e pedidos de demonstração? Esta ação não pode ser desfeita.")) return;
    try {
      const orders = (await listOrders(300)).filter((order) => order.demo);
      for (const order of orders) {
        const items = pageItems(await base44.entities.OrderItem.filter({ order_id: order.id }));
        for (const item of items) await base44.entities.OrderItem.delete(item.id);
        await base44.entities.Order.delete(order.id);
      }
      const products = pageItems(await base44.entities.Product.filter({ demo: true }));
      for (const product of products) await base44.entities.Product.delete(product.id);
      toast.success("Dados de demonstração removidos");
    } catch (error) {
      toast.error(error.message || "Não foi possível remover os dados de demonstração.");
    }
  };

  if (loading || !form) {
    return (
      <div className="flex items-center justify-center py-20 text-sm text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Carregando configurações...
      </div>
    );
  }

  return (
    <div>
    <form onSubmit={save}>
      <h1 className="font-heading text-2xl font-semibold tracking-tight">Configurações</h1>
      <p className="text-sm text-muted-foreground">
        Nome, contato, entrega e formas de pagamento da loja.
      </p>

      <section className="mt-6 rounded-2xl border border-black/5 bg-white p-5">
        <h2 className="font-heading text-base font-semibold">Identidade</h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <Field label="Nome do supermercado">
            <input value={form.store_name} onChange={(event) => set("store_name", event.target.value)} className={field} />
          </Field>
          <Field label="Slogan">
            <input value={form.tagline} onChange={(event) => set("tagline", event.target.value)} className={field} />
          </Field>
          <Field label="WhatsApp (só números com DDI)" className="sm:col-span-2">
            <input value={form.whatsapp} onChange={(event) => set("whatsapp", event.target.value)} className={field} />
          </Field>
          <Field label="Telefone exibido">
            <input value={form.phone_label} onChange={(event) => set("phone_label", event.target.value)} className={field} />
          </Field>
          <Field label="E-mail">
            <input value={form.email} onChange={(event) => set("email", event.target.value)} className={field} />
          </Field>
          <Field label="Instagram">
            <input value={form.instagram} onChange={(event) => set("instagram", event.target.value)} className={field} />
          </Field>
          <Field label="Facebook">
            <input value={form.facebook} onChange={(event) => set("facebook", event.target.value)} className={field} />
          </Field>
          <Field label="Endereço" className="sm:col-span-2">
            <input value={form.address} onChange={(event) => set("address", event.target.value)} className={field} />
          </Field>
          <Field label="CEP">
            <input value={form.cep} onChange={(event) => set("cep", event.target.value)} className={field} />
          </Field>
          <Field label="Horário de funcionamento">
            <input value={form.hours} onChange={(event) => set("hours", event.target.value)} className={field} />
          </Field>
          <Field label="Sobre a loja" className="sm:col-span-2">
            <textarea value={form.about} onChange={(event) => set("about", event.target.value)} rows={3} className={field} />
          </Field>
        </div>
      </section>

      <section className="mt-4 rounded-2xl border border-black/5 bg-white p-5">
        <h2 className="font-heading text-base font-semibold">Entrega</h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-3">
          <Field label="Taxa padrão (R$)">
            <input value={form.delivery_fee} onChange={(event) => set("delivery_fee", event.target.value)} className={field} />
          </Field>
          <Field label="Frete grátis acima de (R$)">
            <input value={form.free_delivery} onChange={(event) => set("free_delivery", event.target.value)} className={field} />
          </Field>
          <Field label="Pedido mínimo (R$)">
            <input value={form.min_order} onChange={(event) => set("min_order", event.target.value)} className={field} />
          </Field>
          <Field label="Prazo estimado" className="sm:col-span-3">
            <input value={form.delivery_estimate} onChange={(event) => set("delivery_estimate", event.target.value)} className={field} />
          </Field>
          <Field label="Bairros atendidos (Bairro;taxa por linha)" className="sm:col-span-3">
            <textarea
              value={form.neighborhoods_text}
              onChange={(event) => set("neighborhoods_text", event.target.value)}
              rows={5}
              className={`${field} font-mono text-xs`}
            />
          </Field>
        </div>
      </section>

      <section className="mt-4 rounded-2xl border border-black/5 bg-white p-5">
        <h2 className="font-heading text-base font-semibold">Pagamento e recebimento</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {[
            ["delivery_enabled", "Aceitar entrega em domicílio"],
            ["pickup_enabled", "Aceitar retirada na loja"],
            ["pix_enabled", "Aceitar Pix online (Stripe)"],
            ["card_on_delivery", "Aceitar cartão na entrega/retirada"],
            ["cash_on_delivery", "Aceitar dinheiro na entrega/retirada"],
          ].map(([key, label]) => (
            <label key={key} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={Boolean(form[key])}
                onChange={(event) => set(key, event.target.checked)}
                className="h-4 w-4 accent-[#0F4C36]"
              />
              {label}
            </label>
          ))}
        </div>
      </section>

      <div className="mt-5 flex flex-wrap gap-3">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-full bg-[#0F4C36] px-5 py-3 text-sm font-semibold text-white disabled:opacity-60"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Salvar configurações
        </button>
        <button
          type="button"
          onClick={removeDemo}
          className="inline-flex items-center gap-2 rounded-full border border-rose-200 bg-white px-5 py-3 text-sm font-medium text-rose-600"
        >
          <Trash2 className="h-4 w-4" /> Remover dados de demonstração
        </button>
      </div>
    </form>
    <OnlinePaymentsSection />

    <PasswordCard />
    </div>
  );
}

const field =
  "w-full rounded-xl border border-black/10 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#0F4C36]";

function Field({ label, children, className = "" }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-xs font-medium text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}