import { secrets } from "base44:runtime";
import { MpOnlineError } from "./errors";

const API = "https://api.mercadopago.com";

export const SECRETS = {
  teste: { access: "MP_ACCESS_TOKEN", public: "MP_PUBLIC_KEY" },
  producao: { access: "MP_ACCESS_TOKEN_PRODUCAO", public: "MP_PUBLIC_KEY_PRODUCAO" },
  webhook: "MP_WEBHOOK_SECRET",
};

export const secretValue = (name) => String(secrets.get(name) || "").trim();

export const accessToken = (environment) =>
  secretValue(SECRETS[environment === "producao" ? "producao" : "teste"].access);

export const publicKey = (environment) =>
  secretValue(SECRETS[environment === "producao" ? "producao" : "teste"].public);

export const mpFetch = async ({
  environment,
  path,
  method = "GET",
  body,
  idempotencyKey,
  timeoutMs = 25000,
}) => {
  const token = accessToken(environment);
  if (!token) {
    throw new MpOnlineError(
      `Access Token do Mercado Pago (${environment}) não configurado. O checkout online está desativado.`,
      503,
    );
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${API}${path}`, {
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
      console.log("mp-online request failed:", method, path, response.status, message);
      throw new MpOnlineError(message, response.status === 401 ? 401 : 502, data);
    }

    return data;
  } catch (error) {
    if (error instanceof MpOnlineError) throw error;
    if (error?.name === "AbortError") {
      throw new MpOnlineError("Mercado Pago não respondeu a tempo. Tente novamente.", 504);
    }
    throw new MpOnlineError("Falha de comunicação com o Mercado Pago.", 502, String(error?.message || error));
  } finally {
    clearTimeout(timer);
  }
};

export const getMe = (environment) => mpFetch({ environment, path: "/users/me" });

export const createOrder = (environment, payload, idempotencyKey) =>
  mpFetch({ environment, path: "/v1/orders", method: "POST", body: payload, idempotencyKey });

export const getOrder = (environment, orderId) =>
  mpFetch({ environment, path: `/v1/orders/${encodeURIComponent(orderId)}` });

export const cancelOrder = (environment, orderId, idempotencyKey) =>
  mpFetch({
    environment,
    path: `/v1/orders/${encodeURIComponent(orderId)}/cancel`,
    method: "POST",
    idempotencyKey,
  });

export const refundOrder = (environment, orderId, amountCents, idempotencyKey) =>
  mpFetch({
    environment,
    path: `/v1/orders/${encodeURIComponent(orderId)}/refund`,
    method: "POST",
    body: amountCents ? { amount: Number((amountCents / 100).toFixed(2)) } : undefined,
    idempotencyKey,
  });