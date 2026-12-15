import { getAdminToken } from "@/lib/admin-db";

const headers = () => ({ "content-type": "application/json", "x-admin-token": getAdminToken() });

const read = async (response) => {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Falha na operação de pagamento.");
  return data;
};

// PDV — ordens de pagamento Point (API de Orders)
export const createCharge = (payload) =>
  fetch("/api/payments/orders", { method: "POST", headers: headers(), body: JSON.stringify(payload) }).then(read);

export const getCharge = (key) =>
  fetch(`/api/payments/orders/${encodeURIComponent(key)}`, { headers: headers() }).then(read);

export const cancelCharge = (key) =>
  fetch(`/api/payments/orders/${encodeURIComponent(key)}`, { method: "DELETE", headers: headers() }).then(read);

export const refundCharge = (key, amountCents) =>
  fetch(`/api/payments/orders/${encodeURIComponent(key)}/refund`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ amount_cents: amountCents }),
  }).then(read);

export const listOrders = () => fetch("/api/payments/orders", { headers: headers() }).then(read);

// Painel — configuração da integração
export const getIntegrationState = () =>
  fetch("/api/payments/mp/status", { headers: headers() }).then(read);

export const saveIntegrationConfig = (payload) =>
  fetch("/api/payments/mp/connect", {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(payload),
  }).then(read);

export const setupStore = (payload) =>
  fetch("/api/payments/mp/setup", {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(payload),
  }).then(read);

export const testConnection = () =>
  fetch("/api/payments/mp/test", { method: "POST", headers: headers() }).then(read);

export const syncProvider = () =>
  fetch("/api/payments/mp/sync", { method: "POST", headers: headers() }).then(read);

export const activateTerminal = (deviceId, label) =>
  fetch("/api/payments/mp/terminal", {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ device_id: deviceId, label }),
  }).then(read);

export const disconnectProvider = () =>
  fetch("/api/payments/mp/disconnect", { method: "POST", headers: headers() }).then(read);

export const getOauthUrl = () => fetch("/api/payments/mp/oauth", { headers: headers() }).then(read);

export const STATUS_LABEL = {
  pending: "Aguardando",
  in_process: "Processando",
  created: "Criada",
  at_terminal: "No terminal",
  processing: "Processando",
  approved: "Aprovado",
  rejected: "Recusado",
  canceled: "Cancelado",
  expired: "Expirado",
  refunded: "Estornado",
  error: "Erro",
};