// Endpoints oficiais do Mercado Pago usados pela integração Point.
// A API de Orders (/v1/orders) é a base da integração; a listagem de terminais
// Point continua no endpoint de dispositivos.

export const MP_API_BASE = "https://api.mercadopago.com";
export const MP_AUTH_BASE = "https://auth.mercadopago.com";

export const ENDPOINTS = {
  usersMe: "/users/me",
  stores: (userId) => `/users/${encodeURIComponent(userId)}/stores`,
  pos: (userId) => `/users/${encodeURIComponent(userId)}/pos`,
  devices: "/point/integration-api/devices",
  device: (deviceId) => `/point/integration-api/devices/${encodeURIComponent(deviceId)}`,
  orders: "/v1/orders",
  order: (orderId) => `/v1/orders/${encodeURIComponent(orderId)}`,
  orderCancel: (orderId) => `/v1/orders/${encodeURIComponent(orderId)}/cancel`,
  orderRefund: (orderId) => `/v1/orders/${encodeURIComponent(orderId)}/refund`,
  payment: (paymentId) => `/v1/payments/${encodeURIComponent(paymentId)}`,
  paymentRefunds: (paymentId) => `/v1/payments/${encodeURIComponent(paymentId)}/refunds`,
  oauthToken: "/oauth/token",
  authorization: "/authorization",
};

export const SECRET_NAMES = {
  teste: "MP_ACCESS_TOKEN",
  producao: "MP_ACCESS_TOKEN_PRODUCAO",
  webhookSecret: "MP_WEBHOOK_SECRET",
  clientId: "MP_CLIENT_ID",
  clientSecret: "MP_CLIENT_SECRET",
};

export const PROVIDER = "mercadopago";

export const CAPABILITIES = [
  "credito",
  "debito",
  "credito_parcelado",
  "pix_terminal",
  "qr_code",
];

export const METHOD_LABELS = {
  credito: "Crédito",
  debito: "Débito",
  credito_parcelado: "Crédito parcelado",
  pix: "Pix",
};

export const STATUS_LABELS = {
  nao_configurado: "Não configurado",
  configurado: "Configurado",
  conectado: "Conectado",
  erro: "Erro",
};