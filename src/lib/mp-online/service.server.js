import { adminClient, markOrderPaid } from "@/lib/orders.server";
import { stripeGet } from "@/lib/stripe.server";
import {
  accessToken,
  cancelOrder as mpCancelOrder,
  createOrder as mpCreateOrder,
  getMe,
  getOrder as mpGetOrder,
  publicKey,
  refundOrder as mpRefundOrder,
  secretValue,
} from "./client.server";
import { MpOnlineError } from "./errors";

const PROVIDERS = {
  stripe: { display_name: "Stripe", methods: ["pix"] },
  mercadopago: { display_name: "Mercado Pago", methods: ["pix", "cartao"] },
};

const asList = (result) => (Array.isArray(result) ? result : result?.items || []);
const admin = (base44) => adminClient(base44);
const nowIso = () => new Date().toISOString();
const amount = (cents) => Number((Number(cents || 0) / 100).toFixed(2));

// Garante um registro por provedor, sem sobrescrever a escolha do administrador.
export const loadProviders = async (base44) => {
  let rows = asList(await admin(base44).entities.OnlinePayments.list({ limit: 10 }));

  for (const [id, meta] of Object.entries(PROVIDERS)) {
    if (rows.find((row) => row.provider === id)) continue;
    const hasKey = id === "stripe" ? Boolean(secretValue("STRIPE_SECRET_KEY")) : false;
    await admin(base44).entities.OnlinePayments.create({
      provider: id,
      display_name: meta.display_name,
      methods: meta.methods,
      enabled: hasKey,
      environment: "teste",
      status: hasKey ? "configurado" : "nao_configurado",
    }).catch(() => null);
  }

  rows = asList(await admin(base44).entities.OnlinePayments.list({ limit: 10 }));
  return rows;
};

const findRow = (rows, provider) => rows.find((row) => row.provider === provider) || null;

export const providerState = async (base44, provider) => {
  const rows = await loadProviders(base44);
  const row = findRow(rows, provider);

  if (provider === "stripe") {
    const key = Boolean(secretValue("STRIPE_SECRET_KEY"));
    return {
      row,
      environment: "teste",
      credentials: { access: key, public: Boolean(secretValue("STRIPE_PUBLISHABLE_KEY")), webhook: Boolean(secretValue("STRIPE_WEBHOOK_SECRET")) },
      methods: PROVIDERS.stripe.methods,
      usable: Boolean(row?.enabled && key),
    };
  }

  const environment = row?.environment === "producao" ? "producao" : "teste";
  const access = Boolean(accessToken(environment));
  const pub = Boolean(publicKey(environment));
  return {
    row,
    environment,
    credentials: {
      access,
      public: pub,
      webhook: Boolean(secretValue("MP_WEBHOOK_SECRET")),
    },
    methods: PROVIDERS.mercadopago.methods,
    usable: Boolean(row?.enabled && access),
  };
};

// Lista pública usada pelo checkout: nunca devolve credenciais privadas.
export const checkoutProviders = async (base44) => {
  const rows = await loadProviders(base44);
  const stripe = await providerState(base44, "stripe");
  const mp = await providerState(base44, "mercadopago");

  return {
    stripe: Boolean(findRow(rows, "stripe")?.enabled && stripe.credentials.access),
    mercadopago: Boolean(findRow(rows, "mercadopago")?.enabled && mp.credentials.access),
    mp_public_key: mp.credentials.public ? publicKey(mp.environment) : "",
    mp_environment: mp.environment,
  };
};

export const enabledProviderIds = async (base44) => {
  const data = await checkoutProviders(base44);
  return Object.keys(PROVIDERS).filter((id) => data[id]);
};

export const saveProvider = async (base44, { provider, enabled, environment }) => {
  const rows = await loadProviders(base44);
  const row = findRow(rows, provider);
  if (!row) throw new MpOnlineError("Provedor de pagamento desconhecido.", 400);

  const nextEnvironment = environment === "producao" ? "producao" : "teste";
  const credentials =
    provider === "stripe"
      ? Boolean(secretValue("STRIPE_SECRET_KEY"))
      : Boolean(accessToken(nextEnvironment));

  if (enabled && !credentials) {
    throw new MpOnlineError(
      provider === "stripe"
        ? "Configure a chave secreta da Stripe antes de ativar."
        : `Configure o Access Token do Mercado Pago (${nextEnvironment}) antes de ativar.`,
      400,
    );
  }

  // Em produção o provedor só é ativado com o segredo do webhook configurado.
  if (enabled && nextEnvironment === "producao") {
    const webhookReady =
      provider === "stripe"
        ? Boolean(secretValue("STRIPE_WEBHOOK_SECRET"))
        : Boolean(secretValue("MP_WEBHOOK_SECRET"));
    if (!webhookReady) {
      throw new MpOnlineError(
        provider === "stripe"
          ? "Configure o segredo do webhook da Stripe (STRIPE_WEBHOOK_SECRET) antes de ativar em produção."
          : "Configure o segredo do webhook do Mercado Pago (MP_WEBHOOK_SECRET) antes de ativar em produção.",
        400,
      );
    }
  }

  return admin(base44).entities.OnlinePayments.update(row.id, {
    enabled: Boolean(enabled),
    environment: nextEnvironment,
    status: enabled ? "configurado" : "nao_configurado",
    methods: PROVIDERS[provider].methods,
  });
};

export const testProvider = async (base44, provider) => {
  const state = await providerState(base44, provider);
  if (!state.row) throw new MpOnlineError("Provedor não encontrado.", 404);

  try {
    let result;
    if (provider === "stripe") {
      if (!state.credentials.access) {
        return { ok: false, provider, error: "Chave secreta da Stripe não configurada." };
      }
      const balance = await stripeGet("/balance");
      const mode = String(secretValue("STRIPE_SECRET_KEY")).startsWith("sk_live") ? "produção" : "testes";
      result = { ok: true, provider, mode, currency: balance?.available?.[0]?.currency || "brl" };
    } else {
      if (!state.credentials.access) {
        return {
          ok: false,
          provider,
          environment: state.environment,
          error: `Access Token do Mercado Pago (${state.environment}) não configurado.`,
        };
      }
      const me = await getMe(state.environment);
      result = {
        ok: true,
        provider,
        environment: state.environment,
        account_id: String(me?.id || ""),
        account_name: [me?.first_name, me?.last_name].filter(Boolean).join(" "),
      };
      await admin(base44).entities.OnlinePayments.update(state.row.id, {
        account_name: result.account_name,
        account_email: String(me?.email || ""),
        public_key: publicKey(state.environment),
      });
    }

    await admin(base44).entities.OnlinePayments.update(state.row.id, {
      status: "conectado",
      last_test_at: nowIso(),
      last_test_result: `OK · ${result.mode || result.environment || "conectado"}`,
    });

    return result;
  } catch (error) {
    await admin(base44).entities.OnlinePayments.update(state.row.id, {
      status: "erro",
      last_test_at: nowIso(),
      last_test_result: String(error?.message || "falha").slice(0, 200),
    }).catch(() => null);
    throw error;
  }
};

const firstPayment = (mpOrder) => mpOrder?.transactions?.payments?.[0] || {};

const paymentStatusOf = (mpOrder) => {
  const payment = firstPayment(mpOrder);
  const status = String(payment?.status || "").toLowerCase();
  const orderStatus = String(mpOrder?.status || "").toLowerCase();
  if (["rejected", "canceled", "cancelled", "refunded", "charged_back"].includes(status)) return status;
  if (status === "approved") return "approved";
  if (["completed", "processed"].includes(orderStatus)) return "approved";
  if (["failed"].includes(orderStatus)) return "rejected";
  if (["canceled", "cancelled", "expired"].includes(orderStatus)) return "canceled";
  return "pending";
};

const amountMatches = (mpOrder, order) => {
  const total = Number(mpOrder?.total_amount ?? firstPayment(mpOrder)?.amount ?? 0);
  return Math.round(total * 100) === Number(order.total_cents || 0);
};

const pixFrom = (mpOrder) => {
  const payment = firstPayment(mpOrder);
  const method = payment?.payment_method || {};
  const code = String(method.qr_code || payment?.qr_code || mpOrder?.qr_code || "");
  const base64 = String(method.qr_code_base64 || payment?.qr_code_base64 || mpOrder?.qr_code_base64 || "");
  return {
    code,
    image: base64 ? `data:image/png;base64,${base64}` : "",
    ticket: String(method.ticket_url || payment?.ticket_url || mpOrder?.ticket_url || ""),
    expires: String(mpOrder?.expiration_time || payment?.date_of_expiration || ""),
  };
};

const payerPayload = (order) => ({
  email:
    order.customer_email ||
    `pedido-${String(order.order_number).toLowerCase()}@mercadoexpress.com.br`,
  first_name: String(order.customer_name || "").split(" ")[0] || "Cliente",
  ...(order.customer_cpf
    ? { identification: { type: "CPF", number: String(order.customer_cpf).replace(/\D/g, "") } }
    : {}),
});

export const createMercadoPagoPix = async (base44, order) => {
  const state = await providerState(base44, "mercadopago");
  if (!state.usable) {
    throw new MpOnlineError(
      "Mercado Pago não está configurado para pagamentos online.",
      503,
    );
  }
  if (order.payment_status === "pago") return { already_paid: true };

  if (order.pix_code && order.pix_expires_at && new Date(order.pix_expires_at) > new Date()) {
    return {
      pix_code: order.pix_code,
      pix_qr_image: order.pix_qr_image,
      pix_expires_at: order.pix_expires_at,
    };
  }

  const value = amount(order.total_cents);
  if (!(value >= 1)) throw new MpOnlineError("Valor do pedido inválido para cobrança.", 400);

  const mpOrder = await mpCreateOrder(
    state.environment,
    {
      type: "online",
      processing_mode: "automatic",
      external_reference: order.order_number,
      total_amount: value,
      description: `Pedido ${order.order_number} — Mercado Express`,
      transactions: {
        payments: [
          {
            amount: value,
            payment_method: { id: "pix", type: "bank_transfer" },
          },
        ],
      },
      payer: payerPayload(order),
    },
    `${order.order_number}-pix`,
  );

  const pix = pixFrom(mpOrder);
  if (!pix.code) throw new MpOnlineError("Mercado Pago não retornou o QR Code Pix.", 502);

  const expiresAt = pix.expires
    ? new Date(pix.expires).toISOString()
    : new Date(Date.now() + 30 * 60 * 1000).toISOString();

  await admin(base44).entities.Order.update(order.id, {
    payment_provider: "mercadopago",
    mp_order_id: String(mpOrder?.id || ""),
    pix_code: pix.code,
    pix_qr_image: pix.image,
    pix_expires_at: expiresAt,
  });

  return { pix_code: pix.code, pix_qr_image: pix.image, pix_expires_at: expiresAt };
};

export const createMercadoPagoCard = async (base44, order, input = {}) => {
  const state = await providerState(base44, "mercadopago");
  if (!state.usable) {
    throw new MpOnlineError("Mercado Pago não está configurado para pagamentos online.", 503);
  }
  if (order.payment_status === "pago") {
    return { status: "approved", already_paid: true, order_number: order.order_number };
  }
  const token = String(input.token || "").trim();
  if (!token) throw new MpOnlineError("Token do cartão ausente. Recarregue a página.", 400);

  const value = amount(order.total_cents);
  const installments = Math.min(12, Math.max(1, Number(input.installments) || 1));

  const mpOrder = await mpCreateOrder(
    state.environment,
    {
      type: "online",
      processing_mode: "automatic",
      external_reference: order.order_number,
      total_amount: value,
      description: `Pedido ${order.order_number} — Mercado Express`,
      transactions: {
        payments: [
          {
            amount: value,
            payment_method: {
              type: "credit_card",
              token,
              installments,
              ...(input.payment_method_id ? { id: String(input.payment_method_id) } : {}),
              ...(input.issuer_id ? { issuer_id: String(input.issuer_id) } : {}),
            },
          },
        ],
      },
      payer: payerPayload(order),
    },
    `${order.order_number}-card-${token.slice(0, 12)}`,
  );

  const payment = firstPayment(mpOrder);
  const status = paymentStatusOf(mpOrder);

  await admin(base44).entities.Order.update(order.id, {
    payment_provider: "mercadopago",
    mp_order_id: String(mpOrder?.id || ""),
    mp_payment_id: String(payment?.id || ""),
  });

  if (status === "approved" && amountMatches(mpOrder, order)) {
    await markOrderPaid(base44, order, "Pagamento com cartão confirmado pelo Mercado Pago");
  } else if (["rejected", "canceled"].includes(status)) {
    await admin(base44).entities.Order.update(order.id, { payment_status: "falhou" });
  }

  return {
    status: status === "approved" ? "approved" : status === "pending" ? "in_process" : status,
    status_detail: String(payment?.status_detail || mpOrder?.status_detail || "").slice(0, 160),
    order_number: order.order_number,
  };
};

// Reconciliação: a fonte da verdade é sempre a consulta à API do Mercado Pago.
export const syncMercadoPagoOrder = async (base44, order) => {
  if (!order || order.payment_provider !== "mercadopago") return order;
  if (order.payment_status === "pago") return order;
  if (!order.mp_order_id) return order;

  try {
    const state = await providerState(base44, "mercadopago");
    if (!state.credentials.access) return order;

    const mpOrder = await mpGetOrder(state.environment, order.mp_order_id);
    const status = paymentStatusOf(mpOrder);

    if (status === "approved" && amountMatches(mpOrder, order)) {
      return markOrderPaid(base44, order, "Pagamento confirmado pelo Mercado Pago");
    }
    if (["rejected", "canceled"].includes(status) && order.payment_status !== "falhou") {
      await admin(base44).entities.Order.update(order.id, { payment_status: "falhou" });
      return { ...order, payment_status: "falhou" };
    }
    return order;
  } catch (error) {
    console.log("mp-online sync failed", error?.message);
    return order;
  }
};

export const cancelMercadoPagoOrder = async (base44, order) => {
  if (!order?.mp_order_id) throw new MpOnlineError("Pedido sem ordem no Mercado Pago.", 409);
  const state = await providerState(base44, "mercadopago");
  await mpCancelOrder(state.environment, order.mp_order_id, `${order.order_number}-cancel`);
  await admin(base44).entities.Order.update(order.id, { payment_status: "falhou" });
  return true;
};

export const refundMercadoPagoOrder = async (base44, order, amountCents) => {
  if (!order?.mp_order_id) throw new MpOnlineError("Pedido sem ordem no Mercado Pago.", 409);
  const state = await providerState(base44, "mercadopago");
  await mpRefundOrder(
    state.environment,
    order.mp_order_id,
    amountCents || order.total_cents,
    `${order.order_number}-refund`,
  );
  return true;
};

export const findOrderByMpOrderId = async (base44, mpOrderId) => {
  const rows = asList(
    await admin(base44).entities.Order.filter({ mp_order_id: String(mpOrderId) }, { limit: 1 }),
  );
  return rows[0] || null;
};