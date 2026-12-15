import { useRef, useState } from "react";
import { Copy, Printer } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Image } from "@/components/ui/image";
import { brl, formatDate } from "@/lib/format";
import { PAYMENT_LABEL } from "@/lib/pdv";

export default function ReceiptDialog({ open, onOpenChange, sale, items = [], settings }) {
  const [width, setWidth] = useState("80");
  const areaRef = useRef(null);

  const print = (size) => {
    setWidth(size);
    window.setTimeout(() => window.print(), 80);
  };

  if (!sale) return null;

  const payments = Array.isArray(sale.payments) ? sale.payments : [];

  const copyText = () => {
    const lines = [
      settings?.store_name || "MERCADO EXPRESS",
      `Venda: ${sale.sale_number}`,
      `Data: ${formatDate(sale.created_date)}`,
      `Operador: ${sale.operator_name}`,
      sale.customer_name ? `Cliente: ${sale.customer_name}` : null,
      "--------------------------------",
      ...items.map(
        (item) =>
          `${item.quantity} ${item.unit} x ${brl(item.unit_price_cents)} ${item.product_name} = ${brl(item.total_cents)}`,
      ),
      "--------------------------------",
      `Subtotal: ${brl(sale.subtotal_cents)}`,
      sale.discount_cents ? `Desconto: -${brl(sale.discount_cents)}` : null,
      `TOTAL: ${brl(sale.total_cents)}`,
      ...payments.map((payment) => `${PAYMENT_LABEL[payment.method] || payment.method}: ${brl(payment.amount_cents)}`),
      sale.change_cents ? `Troco: ${brl(sale.change_cents)}` : null,
      "Comprovante não fiscal",
    ].filter(Boolean);

    navigator.clipboard
      .writeText(lines.join("\n"))
      .then(() => toast.success("Comprovante copiado"))
      .catch(() => toast.error("Não foi possível copiar o comprovante."));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-heading text-lg">Comprovante da venda</DialogTitle>
        </DialogHeader>

        <div className="max-h-[52vh] overflow-y-auto rounded-xl bg-cream p-3">
          <div
            id="pdv-receipt"
            ref={areaRef}
            className="mx-auto bg-white p-4 font-mono text-[11px] leading-relaxed text-black"
            style={{ width: width === "58" ? "58mm" : "80mm" }}
          >
            <div className="text-center">
              {settings?.logo_url ? (
                <Image
                  src={settings.logo_url}
                  alt={settings?.store_name || "Mercado Express"}
                  fittingType="fit"
                  className="mx-auto mb-1 h-10 w-10 object-contain"
                />
              ) : null}
              <p className="text-sm font-bold uppercase">{settings?.store_name || "MERCADO EXPRESS"}</p>
              <p>{settings?.address}</p>
              <p>{settings?.phone_label}</p>
            </div>
            <div className="my-2 border-t border-dashed border-black/40" />
            <p>Venda: {sale.sale_number}</p>
            <p>Data: {formatDate(sale.created_date)}</p>
            <p>Operador: {sale.operator_name}</p>
            {sale.customer_name ? <p>Cliente: {sale.customer_name}</p> : null}
            <div className="my-2 border-t border-dashed border-black/40" />
            {items.map((item) => (
              <div key={item.id} className="mb-1">
                <p className="font-semibold">{item.product_name}</p>
                <div className="flex justify-between">
                  <span>
                    {item.quantity} {item.unit} x {brl(item.unit_price_cents)}
                  </span>
                  <span>{brl(item.total_cents)}</span>
                </div>
                {item.discount_cents > 0 && (
                  <p className="text-right">desconto - {brl(item.discount_cents)}</p>
                )}
              </div>
            ))}
            <div className="my-2 border-t border-dashed border-black/40" />
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span>{brl(sale.subtotal_cents)}</span>
            </div>
            {sale.discount_cents > 0 && (
              <div className="flex justify-between">
                <span>Desconto</span>
                <span>- {brl(sale.discount_cents)}</span>
              </div>
            )}
            <div className="mt-1 flex justify-between text-sm font-bold">
              <span>TOTAL</span>
              <span>{brl(sale.total_cents)}</span>
            </div>
            <div className="my-2 border-t border-dashed border-black/40" />
            {payments.map((payment, index) => (
              <div key={index} className="flex justify-between">
                <span>{PAYMENT_LABEL[payment.method] || payment.method}</span>
                <span>{brl(payment.amount_cents)}</span>
              </div>
            ))}
            {sale.change_cents > 0 && (
              <>
                <div className="flex justify-between">
                  <span>Recebido</span>
                  <span>{brl(sale.received_cents)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Troco</span>
                  <span>{brl(sale.change_cents)}</span>
                </div>
              </>
            )}
            <div className="my-2 border-t border-dashed border-black/40" />
            <p className="text-center">Comprovante não fiscal</p>
            <p className="text-center">Obrigado pela preferência!</p>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => print("58")}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-black/10 py-2.5 text-xs font-semibold"
          >
            <Printer className="h-3.5 w-3.5" /> Imprimir 58 mm
          </button>
          <button
            type="button"
            onClick={() => print("80")}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-black/10 py-2.5 text-xs font-semibold"
          >
            <Printer className="h-3.5 w-3.5" /> Imprimir 80 mm
          </button>
        </div>
        <button
          type="button"
          onClick={copyText}
          className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-black/10 py-2.5 text-xs font-semibold"
        >
          <Copy className="h-3.5 w-3.5" /> Copiar comprovante digital
        </button>
        <button
          type="button"
          onClick={() => onOpenChange(false)}
          className="mt-2 w-full rounded-full bg-[#0F4C36] py-3 text-sm font-semibold text-white"
        >
          Concluir
        </button>
      </DialogContent>
    </Dialog>
  );
}