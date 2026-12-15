import { secrets } from "base44:runtime";
import { ENDPOINTS, MP_API_BASE, MP_AUTH_BASE, SECRET_NAMES } from "./endpoints";
import { MpPointError } from "./errors";

export const secretValue = (name) => String(secrets.get(name) || "").trim();
export const hasSecret = (name) => Boolean(secretValue(name));

export const resolveEnvironment = (config) =>
  config?.environment === "producao" ? "producao" : "teste";

export const secretToken = (environment) =>
  secretValue(environment === "producao" ? SECRET_NAMES.producao : SECRET_NAMES.teste);

export const oauthTokenFrom = (config) => {
  const token = String(config?.oauth_access_token || "").trim();
  if (!token) return "";
  const expires = Date.parse(String(config?.oauth_expires_at || ""));
  if (Number.isFinite(expires) && expires < Date.now() - 60_000) return "";
  return token;
};

export const credentialsState = () => ({
  teste: hasSecret(SECRET_NAMES.teste),
  producao: hasSecret(SECRET_NAMES.producao),
  client_id: hasSecret(SECRET_NAMES.clientId),
  client_secret: hasSecret(SECRET_NAMES.clientSecret),
  webhook_secret: hasSecret(SECRET_NAMES.webhookSecret),
});

export const hasCredentials = (config) => {
  const environment = resolveEnvironment(config);
  return Boolean(credentialsState()[environment] || oauthTokenFrom(config));
};

// Token resolvido apenas no backend: segredo do app ou token OAuth guardado na configuração.
export const accessTokenFor = (config) => {
  const environment = resolveEnvironment(config);
  const token = secretToken(environment) || oauthTokenFrom(config);
  if (!token) {
    throw new MpPointError(
      `Access Token do Mercado Pago (${environment}) não configurado. A integração está desativada.`,
      503,
    );
  }
  return token;
};

// Estado assinado (anti-CSRF) do retorno OAuth: impede que um código de terceiros
// conecte outra conta Mercado Pago a este app.
const stateSecret = () => {
  const value = String(secrets.get("ADMIN_SESSION_SECRET") || "");
  if (!value) {
    throw new MpPointError(
      "ADMIN_SESSION_SECRET não configurado: não é possível proteger o retorno do OAuth.",
      503,
    );
  }
  return value;
};

const signState = async (stamp) => {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(stateSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`mp-oauth:${stamp}`));
  return [...new Uint8Array(mac)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
};

export const buildOAuthState = async () => {
  const stamp = Date.now();
  return `${stamp}.${await signState(stamp)}`;
};

export const verifyOAuthState = async (state) => {
  const [stamp, signature] = String(state || "").split(".");
  if (!stamp || !signature || !Number.isFinite(Number(stamp))) return false;
  if (Math.abs(Date.now() - Number(stamp)) > 15 * 60 * 1000) return false;
  return signature === (await signState(stamp));
};

export const buildAuthorizationUrl = async ({ origin }) => {
  const clientId = secretValue(SECRET_NAMES.clientId);
  if (!clientId) {
    throw new MpPointError(
      "MP_CLIENT_ID não configurado. O fluxo OAuth exige a aplicação do Mercado Pago nos segredos do app.",
      503,
    );
  }
  const params = new URLSearchParams({
    client_id: clientId,
    response_type: "code",
    platform_id: "mp",
    state: await buildOAuthState(),
    redirect_uri: `${origin}/api/public-routes/mp-oauth-callback`,
  });
  return `${MP_AUTH_BASE}${ENDPOINTS.authorization}?${params.toString()}`;
};

export const exchangeCodeForToken = async ({ code, redirectUri }) => {
  const clientId = secretValue(SECRET_NAMES.clientId);
  const clientSecret = secretValue(SECRET_NAMES.clientSecret);
  if (!clientId || !clientSecret) {
    throw new MpPointError("MP_CLIENT_ID e MP_CLIENT_SECRET precisam estar configurados.", 503);
  }

  const response = await fetch(`${MP_API_BASE}${ENDPOINTS.oauthToken}`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({
      client_id: clientId,
      client_secret: clientSecret,
      code,
      grant_type: "authorization_code",
      redirect_uri: redirectUri,
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data?.access_token) {
    throw new MpPointError(
      data?.message || "Não foi possível trocar o código de autorização por um token.",
      502,
      data,
    );
  }

  const expiresIn = Number(data.expires_in) || 0;
  return {
    access_token: String(data.access_token),
    refresh_token: String(data.refresh_token || ""),
    scope: String(data.scope || ""),
    expires_at: expiresIn ? new Date(Date.now() + expiresIn * 1000).toISOString() : "",
    user_id: String(data.user_id || ""),
  };
};