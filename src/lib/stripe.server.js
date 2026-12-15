import { secrets } from "base44:runtime";

const API = "https://api.stripe.com/v1";

export function stripeKey() {
  const key = secrets.get("STRIPE_SECRET_KEY");
  if (!key) throw new Error("Pagamento online não configurado.");
  return key;
}

export async function stripeRequest(path, params) {
  const body = params instanceof URLSearchParams ? params : new URLSearchParams(params);
  const response = await fetch(`${API}${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${stripeKey()}`,
      "Stripe-Version": "2025-10-29.clover",
      "content-type": "application/x-www-form-urlencoded",
      "Idempotency-Key": crypto.randomUUID(),
    },
    body: body.toString(),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    console.log("stripe error", data?.error?.message);
    const error = new Error(data?.error?.message || "Não foi possível processar o pagamento.");
    error.status = 402;
    throw error;
  }
  return data;
}

export async function stripeGet(path) {
  const response = await fetch(`${API}${path}`, {
    headers: {
      Authorization: `Bearer ${stripeKey()}`,
      "Stripe-Version": "2025-10-29.clover",
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    console.log("stripe error", data?.error?.message);
    const error = new Error(data?.error?.message || "Não foi possível consultar o pagamento.");
    error.status = 402;
    throw error;
  }
  return data;
}

export async function verifyStripeSignature(rawBody, signatureHeader, secret) {
  if (!signatureHeader || !secret) return false;
  const parts = signatureHeader.split(",");
  const timestamp = parts.find((part) => part.startsWith("t="))?.slice(2);
  const signatures = parts.filter((part) => part.startsWith("v1=")).map((part) => part.slice(3));
  if (!timestamp || signatures.length === 0) return false;
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 600) return false;

  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(`${timestamp}.${rawBody}`),
  );
  const digest = [...new Uint8Array(mac)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  return signatures.includes(digest);
}

export function webhookSecret() {
  return secrets.get("STRIPE_WEBHOOK_SECRET") || "";
}