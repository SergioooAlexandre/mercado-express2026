import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  CheckCircle2,
  ClipboardCopy,
  Loader2,
  MessageCircle,
  Package,
  RefreshCw,
  Store,
  Truck,
} from "lucide-react";
import { Image } from "@/components/ui/image";
import ProductPhoto from "@/components/site/ProductPhoto";
import MpCardPayment from "@/components/site/MpCardPayment";
import { createPixCharge, fetchOrder } from "@/lib/order-client";
import { buildWhatsAppMessage, whatsappLink } from "@/lib/whatsapp";
import { brl, formatDate, formatQty } from "@/lib/format";
import { useSettings } from "@/lib/queries";

export const Route = createFileRoute("/_site/pedido/$orderNumber")({
  head: () => ({ meta: [{ title: "Acompanhe seu pedido — MERCADO EXPRESS" }] }),
  component: OrderPage,
});

const STATUS_LABELS = {
  aguardando_pagamento: "Aguardando pagamento",
  pedido_recebido: "Pedido recebido",
  pagamento_confirmado: "Pagamento confirmado",
  em_preparacao: "Em preparação",
  pronto_retirada: "Pronto para retirada",
  saiu_entrega: "Saiu para entrega",
  entregue: "Entregue",
  cancelado: "Cancelado",
};

function OrderPage() {
  const { orderNumber } = Route.useParams();
  const settings = useSettings();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [pix, setPix] = useState(null);
  const [pixError, setPixError] = useState("");
  const [copied, setCopied] = useState(false);

  const load = async () => {
    try {
      const data = await fetchOrder(orderNumber);
      setOrder(data);
      setError("");
      return data;
    } catch (loadError) {
      setError(loadError.message);
      return null;
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [orderNumber]);

  useEffect(() => {
    if (!order || order.payment_method !== "pix" || order.payment_status === "pago") return;
    let cancelled = false;
    createPixCharge(order.order_number)
      .then((charge) => {
        if (!cancelled) setPix(charge);
      })
      .catch((chargeError) => {
        if (!cancelled) setPixError(chargeError.message);
      });
    return () => {
      cancelled = true;
    };
  }, [order?.order_number, order?.payment_method, order?.payment_status]);

  useEffect(() => {
    if (!order || order.payment_method !== "pix" || order.payment_status === "pago") return;
    const timer = setInterval(() => load(), 8000);
    return () => clearInterval(timer);
  }, [order?.order_number, order?.payment_method, order?.payment_status]);

  if (loading) {
    return (
      <div className="mx-container flex items-center justify-center py-24 text-sm text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Carregando pedido...
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="mx-container flex flex-col items-center gap-3 py-24 text-center">
        <h1 className="font-heading text-2xl font-semibold">Pedido não encontrado</h1>
        <p className="max-w-sm text-sm text-muted-foreground">{error}</p>
        <Link to="/catalogo" className="mt-2 rounded-full bg-brand px-5 py-2.5 text-sm font-medium text-primary-foreground">
          Voltar ao catálogo
        </Link>
      </div>
    );
  }

  const paid = order.payment_status === "pago";
  const message = buildWhatsAppMessage(order);
  const copyPix = async () => {
    if (!pix?.pix_code) return;
    try {
      await navigator.clipboard.writeText(pix.pix_code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="mx-container py-8">
      <div className="rounded-3xl border border-black/5 bg-white p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-clay">
              Pedido #{order.order_number}
            </p>
            <h1 className="mt-2 font-heading text-3xl font-semibold tracking-tight">
              {paid ? "Pagamento confirmado!" : "Recebemos seu pedido"}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {order.customer_name} · {formatDate(order.created_date)}
            </p>
          </div>
          <span
            className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
              paid ? "bg-brand-soft text-brand" : "bg-clay-soft text-clay"
            }`}
          >
            {STATUS_LABELS[order.status] || order.status}
          </span>
        </div>

        {order.payment_method === "pix" && !paid && (
          <div className="mt-6 grid gap-6 rounded-2xl border border-black/5 bg-cream/60 p-5 sm:grid-cols-[auto_1fr]">
            <div className="mx-auto w-44 rounded-xl bg-white p-3">
              {pix?.pix_qr_image ? (
                <Image src={pix.pix_qr_image} alt="QR Code Pix" className="h-full w-full object-contain" />
              ) : (
                <div className="flex h-36 items-center justify-center text-xs text-muted-foreground">
                  {pixError ? "Pix indisponível" : "Gerando QR Code..."}
                </div>
              )}
            </div>
            <div>
              <h2 className="font-heading text-lg font-semibold">Pague com Pix para confirmar</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Valor de {brl(order.total_cents)}. A confirmação é automática em poucos segundos após o pagamento.
              </p>
              {pixError && <p className="mt-2 text-xs text-destructive">{pixError}</p>}
              {pix?.pix_code && (
                <>
                  <div className="mt-3 break-all rounded-xl border border-dashed border-black/15 bg-white p-3 text-[11px] leading-relaxed text-muted-foreground">
                    {pix.pix_code}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={copyPix}
                      className="inline-flex items-center gap-2 rounded-full bg-brand px-4 py-2.5 text-xs font-semibold text-primary-foreground"
                    >
                      <ClipboardCopy className="h-3.5 w-3.5" />
                      {copied ? "Código copiado" : "Copiar código Pix"}
                    </button>
                    <button
                      type="button"
                      onClick={load}
                      className="inline-flex items-center gap-2 rounded-full border border-black/10 px-4 py-2.5 text-xs font-medium"
                    >
                      <RefreshCw className="h-3.5 w-3.5" /> Já paguei
                    </button>
                  </div>
                  {pix.pix_expires_at && (
                    <p className="mt-3 text-[11px] text-muted-foreground">
                      Código válido até {formatDate(pix.pix_expires_at)}.
                    </p>
                  )}
                </>
              )}
            </div>
          </div>
        )}

        {order.payment_provider === "mercadopago" && order.payment_method === "cartao" && !paid && (
          <MpCardPayment order={order} onPaid={load} />
        )}

        {paid && (
          <div className="mt-6 flex items-start gap-3 rounded-2xl bg-brand-soft p-4 text-sm text-brand">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
            <p>
              Recebemos seu pagamento e o pedido já entrou na fila de separação. Você pode acompanhar pelo WhatsApp.
            </p>
          </div>
        )}

        <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          <div>
            <h2 className="flex items-center gap-2 font-heading text-lg font-semibold">
              <Package className="h-4 w-4 text-brand" /> Itens do pedido
            </h2>
            <ul className="mt-3 divide-y divide-black/5">
              {order.items.map((item) => (
                <li key={item.product_name} className="flex items-center gap-3 py-3">
                  <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-black/5 bg-cream">
                    <ProductPhoto product={item} className="h-full w-full object-contain p-1" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{item.product_name}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatQty(item.quantity, item.unit)} × {brl(item.unit_price_cents)}
                    </p>
                  </div>
                  <span className="text-sm font-semibold">{brl(item.total_cents)}</span>
                </li>
              ))}
            </ul>

            <dl className="mt-4 space-y-1.5 border-t border-black/5 pt-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Subtotal</dt>
                <dd>{brl(order.subtotal_cents)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">
                  {order.delivery_type === "retirada" ? "Retirada" : "Entrega"}
                </dt>
                <dd>{order.delivery_fee_cents === 0 ? "Grátis" : brl(order.delivery_fee_cents)}</dd>
              </div>
              <div className="flex justify-between border-t border-black/5 pt-2 text-base font-semibold">
                <dt>Total</dt>
                <dd>{brl(order.total_cents)}</dd>
              </div>
            </dl>
          </div>

          <div className="space-y-4">
            <div className="rounded-2xl bg-cream/70 p-4 text-sm">
              <p className="flex items-center gap-2 font-semibold">
                {order.delivery_type === "retirada" ? (
                  <>
                    <Store className="h-4 w-4 text-brand" /> Retirada na loja
                  </>
                ) : (
                  <>
                    <Truck className="h-4 w-4 text-brand" /> Entrega
                  </>
                )}
              </p>
              {order.delivery_type === "retirada" ? (
                <p className="mt-1 text-muted-foreground">{settings.address}</p>
              ) : (
                <p className="mt-1 text-muted-foreground">
                  {order.street}, {order.street_number}
                  {order.complement ? ` - ${order.complement}` : ""}
                  <br />
                  {order.district}, {order.city} · CEP {order.cep}
                  {order.delivery_window ? ` · ${order.delivery_window}` : ""}
                </p>
              )}
              <p className="mt-3 text-xs text-muted-foreground">
                Pagamento: {order.payment_method === "pix" ? "Pix" : order.payment_method === "cartao" ? "Cartão" : "Dinheiro"}
                {order.payment_method === "dinheiro" && order.needs_change
                  ? ` · troco para ${brl(order.change_for_cents)}`
                  : ""}
              </p>
              {order.notes && <p className="mt-2 text-xs text-muted-foreground">Obs.: {order.notes}</p>}
            </div>

            <a
              href={whatsappLink(settings.whatsapp, message)}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-center gap-2 rounded-full bg-brand px-5 py-3 text-sm font-semibold text-primary-foreground transition hover:bg-brand/90"
            >
              <MessageCircle className="h-4 w-4" />
              {paid ? "Acompanhar pelo WhatsApp" : "Enviar pedido pelo WhatsApp"}
            </a>
            <Link
              to="/catalogo"
              className="block rounded-full border border-black/10 py-2.5 text-center text-sm font-medium transition hover:border-brand/40"
            >
              Continuar comprando
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}