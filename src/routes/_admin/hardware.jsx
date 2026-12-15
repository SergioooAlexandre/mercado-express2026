import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Loader2, Printer, Save, ScanBarcode } from "lucide-react";
import { toast } from "sonner";
import { base44Admin as base44 } from "@/lib/admin-db";
import { pageItems } from "@/lib/admin-api";

export const Route = createFileRoute("/_admin/hardware")({
  head: () => ({ meta: [{ title: "Hardware do caixa — MERCADO EXPRESS" }] }),
  component: HardwarePage,
});

const field =
  "w-full rounded-xl border border-black/10 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#0F4C36]";

const DEFAULTS = {
  printer_width: "80",
  printer_name: "",
  print_on_terminal: true,
  barcode_reader: "USB HID",
  barcode_min_length: 6,
  barcode_enter_suffix: true,
  qr_reader: "USB HID",
};

function HardwarePage() {
  const [config, setConfig] = useState(null);
  const [form, setForm] = useState(DEFAULTS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const record = pageItems(await base44.entities.PaymentConfigurations.list({ limit: 1 }))[0] || null;
        if (!active) return;
        setConfig(record);
        setForm({ ...DEFAULTS, ...(record || {}) });
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      const payload = {
        printer_width: form.printer_width,
        printer_name: form.printer_name || "",
        print_on_terminal: Boolean(form.print_on_terminal),
        barcode_reader: form.barcode_reader || "USB HID",
        barcode_min_length: Number(form.barcode_min_length) || 6,
        barcode_enter_suffix: Boolean(form.barcode_enter_suffix),
        qr_reader: form.qr_reader || "USB HID",
      };
      if (config) await base44.entities.PaymentConfigurations.update(config.id, payload);
      else {
        const created = await base44.entities.PaymentConfigurations.create({
          provider: "mercadopago",
          environment: "teste",
          status: "nao_configurado",
          ...payload,
        });
        setConfig(created);
      }
      toast.success("Configurações de hardware salvas");
    } catch (error) {
      toast.error(error.message || "Não foi possível salvar.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-sm text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Carregando hardware...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-heading text-2xl font-semibold tracking-tight">Hardware do caixa</h1>
        <p className="text-sm text-muted-foreground">
          Impressora térmica, leitores e preferências do ponto de venda.
        </p>
      </div>

      <Link
        to="/integracoes/mercado-pago-point"
        className="flex items-center justify-between gap-3 rounded-2xl border border-[#0F4C36]/15 bg-[#0F4C36]/5 px-5 py-4 text-sm"
      >
        <span>
          <strong className="font-semibold">Mercado Pago Point</strong>
          <span className="block text-xs text-muted-foreground">
            Terminal, loja, caixa e credenciais ficam em Integrações.
          </span>
        </span>
        <ArrowRight className="h-4 w-4 shrink-0 text-[#0F4C36]" />
      </Link>

      <section className="rounded-2xl border border-black/5 bg-white p-5">
        <div className="flex items-center gap-2">
          <Printer className="h-4 w-4 text-[#0F4C36]" />
          <h2 className="font-heading text-base font-semibold">Impressora térmica</h2>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-muted-foreground">Largura da bobina</span>
            <select
              value={form.printer_width}
              onChange={(event) => setForm((prev) => ({ ...prev, printer_width: event.target.value }))}
              className={field}
            >
              <option value="58">58 mm</option>
              <option value="80">80 mm</option>
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-muted-foreground">Nome no sistema</span>
            <input
              value={form.printer_name || ""}
              onChange={(event) => setForm((prev) => ({ ...prev, printer_name: event.target.value }))}
              placeholder="Ex.: Elgin i9"
              className={field}
            />
          </label>
        </div>

        <label className="mt-3 flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={Boolean(form.print_on_terminal)}
            onChange={(event) => setForm((prev) => ({ ...prev, print_on_terminal: event.target.checked }))}
            className="h-4 w-4 accent-[#0F4C36]"
          />
          Imprimir comprovante na maquininha Point
        </label>

        <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
          O comprovante do PDV usa a impressão do navegador no formato da bobina escolhida. Impressão
          silenciosa e gaveta de dinheiro exigem um agente local, porque o navegador não acessa a porta
          USB ou serial diretamente.
        </p>
      </section>

      <section className="rounded-2xl border border-black/5 bg-white p-5">
        <div className="flex items-center gap-2">
          <ScanBarcode className="h-4 w-4 text-[#0F4C36]" />
          <h2 className="font-heading text-base font-semibold">Leitores</h2>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-muted-foreground">Leitor de código de barras</span>
            <input
              value={form.barcode_reader || ""}
              onChange={(event) => setForm((prev) => ({ ...prev, barcode_reader: event.target.value }))}
              className={field}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-muted-foreground">Leitor de QR Code</span>
            <input
              value={form.qr_reader || ""}
              onChange={(event) => setForm((prev) => ({ ...prev, qr_reader: event.target.value }))}
              className={field}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-muted-foreground">Tamanho mínimo do código</span>
            <input
              type="number"
              min={4}
              max={20}
              value={form.barcode_min_length}
              onChange={(event) => setForm((prev) => ({ ...prev, barcode_min_length: event.target.value }))}
              className={field}
            />
          </label>
          <label className="mt-6 flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={Boolean(form.barcode_enter_suffix)}
              onChange={(event) => setForm((prev) => ({ ...prev, barcode_enter_suffix: event.target.checked }))}
              className="h-4 w-4 accent-[#0F4C36]"
            />
            Leitor envia Enter ao final
          </label>
        </div>

        <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
          Leitores USB HID funcionam como teclado: a leitura acontece no PDV mesmo sem a integração
          com a maquininha ativa.
        </p>

        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#0F4C36] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Salvar configurações
        </button>
      </section>
    </div>
  );
}