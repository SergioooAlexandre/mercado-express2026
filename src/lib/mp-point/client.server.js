import { ENDPOINTS, MP_API_BASE } from "./endpoints";
import { MpPointError } from "./errors";

const request = async ({
  token,
  path,
  method = "GET",
  body,
  idempotencyKey,
  query,
  timeoutMs = 25000,
}) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const search = query ? `?${new URLSearchParams(query).toString()}` : "";

  try {
    const response = await fetch(`${MP_API_BASE}${path}${search}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        ...(idempotencyKey ? { "X-Idempotency-Key": idempotencyKey } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    const text = await response.text();
    const data = text ? JSON.parse(text) : {};

    if (!response.ok) {
      const message =
        data?.message || data?.error || `Mercado Pago respondeu ${response.status} para ${path}`;
      console.log("mp-point request failed:", method, path, response.status, message);
      throw new MpPointError(message, response.status === 401 ? 401 : 502, data);
    }

    return data;
  } catch (error) {
    if (error instanceof MpPointError) throw error;
    if (error?.name === "AbortError") {
      throw new MpPointError("Mercado Pago não respondeu a tempo. Tente novamente.", 504);
    }
    throw new MpPointError("Falha de comunicação com o Mercado Pago.", 502, String(error?.message || error));
  } finally {
    clearTimeout(timer);
  }
};

export const getMe = (token) => request({ token, path: ENDPOINTS.usersMe });

export const listDevices = async (token) => {
  const data = await request({
    token,
    path: ENDPOINTS.devices,
    query: { offset: "0", limit: "50" },
  });
  return Array.isArray(data?.devices) ? data.devices : [];
};

export const getDevice = (token, deviceId) => request({ token, path: ENDPOINTS.device(deviceId) });

export const setOperatingMode = (token, deviceId, mode = "PDV") =>
  request({
    token,
    path: ENDPOINTS.device(deviceId),
    method: "PATCH",
    body: { operating_mode: mode },
  });

export const listStores = async (token, userId) => {
  const data = await request({ token, path: ENDPOINTS.stores(userId) });
  return data?.results || [];
};

export const createStore = (token, userId, payload) =>
  request({ token, path: ENDPOINTS.stores(userId), method: "POST", body: payload });

export const listPos = async (token, userId) => {
  const data = await request({ token, path: ENDPOINTS.pos(userId) });
  return data?.results || [];
};

export const createPos = (token, userId, payload) =>
  request({ token, path: ENDPOINTS.pos(userId), method: "POST", body: payload });

export const createOrder = (token, payload, idempotencyKey) =>
  request({
    token,
    path: ENDPOINTS.orders,
    method: "POST",
    body: payload,
    idempotencyKey,
  });

export const getOrder = (token, orderId) => request({ token, path: ENDPOINTS.order(orderId) });

export const cancelOrder = (token, orderId, idempotencyKey) =>
  request({
    token,
    path: ENDPOINTS.orderCancel(orderId),
    method: "POST",
    idempotencyKey,
  });

export const refundOrder = (token, orderId, amountCents, idempotencyKey) =>
  request({
    token,
    path: ENDPOINTS.orderRefund(orderId),
    method: "POST",
    body: amountCents ? { amount: Number((amountCents / 100).toFixed(2)) } : undefined,
    idempotencyKey,
  });

export const getPayment = (token, paymentId) => request({ token, path: ENDPOINTS.payment(paymentId) });

export const refundPayment = (token, paymentId, amountCents, idempotencyKey) =>
  request({
    token,
    path: ENDPOINTS.paymentRefunds(paymentId),
    method: "POST",
    body: amountCents ? { amount: Number((amountCents / 100).toFixed(2)) } : undefined,
    idempotencyKey,
  });