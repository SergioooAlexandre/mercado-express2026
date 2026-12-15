// Normalização de payloads do Mercado Pago. Funções puras, sem segredos.

export const asList = (result) => {
  if (Array.isArray(result)) return result;
  if (!result) return [];
  return (
    result.items ||
    result.results ||
    result.devices ||
    result.elements ||
    result.data ||
    []
  );
};

export const firstRecord = (result) => asList(result)[0] || null;

const digits = (value) => String(value ?? "").replace(/\D/g, "");

export const mapPaymentStatus = (status) => {
  const value = String(status || "").toLowerCase();
  if (["approved", "accredited"].includes(value)) return "approved";
  if (["rejected", "cancelled", "canceled"].includes(value)) return value === "rejected" ? "rejected" : "canceled";
  if (["refunded", "charged_back"].includes(value)) return "refunded";
  if (["pending", "authorized"].includes(value)) return "pending";
  if (["in_process", "in_mediation", "processing"].includes(value)) return "in_process";
  if (["error", "failed"].includes(value)) return "error";
  return "pending";
};

export const mapOrderStatus = (mpOrder) => {
  const status = String(mpOrder?.status || "").toLowerCase();
  const paymentStatus = mapPaymentStatus(mpOrder?.transactions?.payments?.[0]?.status);

  if (["completed", "processed"].includes(status)) return paymentStatus === "approved" ? "approved" : "processing";
  if (["canceled", "cancelled"].includes(status)) return "canceled";
  if (["failed"].includes(status)) return paymentStatus === "rejected" ? "rejected" : "error";
  if (["expired"].includes(status)) return "expired";
  if (["action_required", "at_terminal", "waiting_terminal"].includes(status)) return "at_terminal";
  if (["processing", "in_process"].includes(status)) return "processing";
  return "created";
};

export const mapOrder = (mpOrder, environment) => {
  const payment = mpOrder?.transactions?.payments?.[0] || {};
  const paymentMethod = payment?.payment_method || {};
  const status = mapOrderStatus(mpOrder);

  return {
    status,
    status_detail: String(mpOrder?.status_detail || payment?.status_detail || mpOrder?.status || "").slice(0, 160),
    external_order_id: String(mpOrder?.id || ""),
    external_reference: String(mpOrder?.external_reference || ""),
    environment,
    amount_cents: Math.round(Number(payment?.amount || mpOrder?.total_amount || 0) * 100),
    qr_code: String(payment?.qr_code || mpOrder?.qr_code || ""),
    qr_code_base64: String(payment?.qr_code_base64 || ""),
    ticket_url: String(payment?.ticket_url || ""),
    receipt_url: String(mpOrder?.receipt_url || ""),
    expires_at: String(mpOrder?.expiration_time || payment?.date_of_expiration || ""),
    paid_at: status === "approved" ? String(payment?.date_approved || mpOrder?.last_updated_date || "") : "",
    payment: {
      external_payment_id: String(payment?.id || ""),
      status: mapPaymentStatus(payment?.status),
      status_detail: String(payment?.status_detail || "").slice(0, 160),
      method: String(paymentMethod?.type || ""),
      installments: Number(paymentMethod?.installments || 1),
      brand: String(paymentMethod?.id || "").slice(0, 40),
      last4: String(payment?.last_four_digits || paymentMethod?.last_four_digits || "").slice(0, 4),
      authorization_code: String(payment?.authorization_code || "").slice(0, 40),
      nsu: String(
        payment?.transaction_details?.nsu ||
          payment?.transaction_details?.acquirer_reference ||
          "",
      ).slice(0, 60),
      qr_code: String(payment?.qr_code || ""),
      qr_code_base64: String(payment?.qr_code_base64 || ""),
      ticket_url: String(payment?.ticket_url || ""),
    },
  };
};

export const normalizeDevice = (device, environment) => ({
  device_id: String(device?.id || device?.device_id || ""),
  label: String(device?.name || device?.id || ""),
  serial_number: String(device?.serial_number || device?.pos_id || "").slice(0, 60),
  model: String(device?.model || device?.product_name || "").slice(0, 60),
  operating_mode: ["PDV", "STANDALONE"].includes(device?.operating_mode)
    ? device.operating_mode
    : "desconhecido",
  store_id: String(device?.store_id || ""),
  pos_id: String(device?.pos_id || ""),
  environment,
  last_seen: String(device?.last_operating_mode_update || device?.last_seen || ""),
});

export const buildOrderPayload = ({
  amountCents,
  method,
  installments = 1,
  reference,
  deviceId,
  description,
  printOnTerminal = true,
}) => {
  const type =
    method === "debito" ? "debit_card" : method === "pix" ? "pix" : "credit_card";
  const parcels = method === "credito_parcelado" ? Math.max(2, Number(installments) || 2) : 1;

  return {
    type: "point",
    processing_mode: "automatic",
    external_reference: reference,
    description: String(description || `Venda PDV ${reference}`).slice(0, 120),
    transactions: {
      payments: [
        {
          amount: Number((Number(amountCents) / 100).toFixed(2)),
          payment_method: { type, installments: parcels },
        },
      ],
    },
    config: {
      point: {
        terminal_id: deviceId,
        print_on_terminal: Boolean(printOnTerminal),
      },
    },
  };
};

export const publicOrder = (order) => {
  if (!order) return null;
  const { oauth_access_token, oauth_refresh_token, ...safe } = order;
  return safe;
};

export const isFinalStatus = (status) =>
  ["approved", "rejected", "canceled", "expired", "refunded"].includes(status);

export const centsFromAmount = (amount) => Math.round(Number(digits(amount) || 0));