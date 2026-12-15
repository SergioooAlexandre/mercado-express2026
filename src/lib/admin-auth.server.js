import { secrets } from "base44:runtime";

const ITERATIONS = 100000;
const SESSION_HOURS = 12;
const SESSION_HEADER = "x-admin-token";

const encoder = new TextEncoder();

const toHex = (bytes) =>
  [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, "0")).join("");

const fromHex = (hex) => {
  const clean = String(hex || "");
  const bytes = new Uint8Array(Math.floor(clean.length / 2));
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = parseInt(clean.slice(index * 2, index * 2 + 2), 16);
  }
  return bytes;
};

const sameValue = (left, right) => {
  const a = String(left);
  const b = String(right);
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let index = 0; index < a.length; index += 1) diff |= a.charCodeAt(index) ^ b.charCodeAt(index);
  return diff === 0;
};

const derive = async (password, salt) => {
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: ITERATIONS, hash: "SHA-256" },
    key,
    256,
  );
  return toHex(bits);
};

export const hashPassword = async (password) => {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2-sha256$${ITERATIONS}$${toHex(salt)}$${await derive(password, salt)}`;
};

export const checkPassword = async (password, stored) => {
  const [algorithm, iterations, salt, hash] = String(stored || "").split("$");
  if (algorithm !== "pbkdf2-sha256" || Number(iterations) !== ITERATIONS || !salt || !hash) return false;
  return sameValue(await derive(password, fromHex(salt)), hash);
};

export const passwordProblem = (password) => {
  const value = String(password || "");
  if (value.length < 8) return "A senha precisa ter pelo menos 8 caracteres.";
  if (value.length > 120) return "A senha é muito longa.";
  if (!/[a-zA-Z]/.test(value) || !/[0-9]/.test(value)) return "Use pelo menos uma letra e um número.";
  return "";
};

const sessionSecret = () => {
  const value = secrets.get("ADMIN_SESSION_SECRET");
  if (!value) throw new Error("ADMIN_SESSION_SECRET não configurado");
  return value;
};

const sign = async (message) => {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(sessionSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return toHex(await crypto.subtle.sign("HMAC", key, encoder.encode(message)));
};

export const createSessionToken = async () => {
  const expires = Date.now() + SESSION_HOURS * 3600 * 1000;
  return `${expires}.${await sign(`mx-admin:${expires}`)}`;
};

export const verifySessionToken = async (token) => {
  const [expires, signature] = String(token || "").split(".");
  if (!expires || !signature) return false;
  if (Number(expires) < Date.now()) return false;
  return sameValue(signature, await sign(`mx-admin:${expires}`));
};

export const readSessionToken = (request) => (request.headers.get(SESSION_HEADER) || "").trim();

// Protege as rotas do painel: só quem entrou com a senha administrativa recebe o token assinado.
export const isValidAdminRequest = async (request) => {
  const token = readSessionToken(request);
  if (!token) return false;
  try {
    return await verifySessionToken(token);
  } catch {
    return false;
  }
};