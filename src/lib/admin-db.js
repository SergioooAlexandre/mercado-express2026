import { base44 } from "@/api/base44Client";

const TOKEN_KEY = "mx_admin_token";

const OPS = [
  "list",
  "filter",
  "get",
  "count",
  "aggregate",
  "create",
  "update",
  "delete",
  "bulkCreate",
  "bulkUpdate",
  "updateMany",
  "deleteMany",
];

export const getAdminToken = () =>
  typeof window === "undefined" ? "" : window.localStorage.getItem(TOKEN_KEY) || "";

export const setAdminToken = (token) => window.localStorage.setItem(TOKEN_KEY, token);

export const clearAdminToken = () => window.localStorage.removeItem(TOKEN_KEY);

const request = async (entity, op, args) => {
  const response = await fetch("/api/admin/db", {
    method: "POST",
    headers: { "content-type": "application/json", "x-admin-token": getAdminToken() },
    body: JSON.stringify({ entity, op, args }),
  });
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 401 && typeof window !== "undefined") {
      clearAdminToken();
      window.location.href = "/painel";
    }
    const error = new Error(data.error || "Não foi possível concluir a operação.");
    error.status = response.status;
    throw error;
  }

  return data.result;
};

const clients = new Map();

const clientFor = (name) => {
  if (!clients.has(name)) {
    const client = {};
    OPS.forEach((op) => {
      client[op] = (...args) => request(name, op, args);
    });
    clients.set(name, client);
  }
  return clients.get(name);
};

// O painel fala com o backend usando a senha administrativa, sem conta de usuário.
export const base44Admin = {
  entities: new Proxy({}, { get: (_, name) => (typeof name === "string" ? clientFor(name) : undefined) }),
  integrations: base44.integrations,
};