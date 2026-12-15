import { createFileRoute } from "@tanstack/react-router";
import { checkPassword, createSessionToken } from "@/lib/admin-auth.server";

const MAX_FAILURES = 5;
const LOCK_MINUTES = 15;

const json = (body, status = 200) => Response.json(body, { status });
const firstRecord = (result) => (Array.isArray(result) ? result : result?.items || [])[0];

const hashIdentifier = async (value) => {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`mx-admin:${value}`));
  return [...new Uint8Array(digest)]
    .slice(0, 16)
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
};

const clientIp = (request) =>
  request.headers.get("cf-connecting-ip") ||
  request.headers.get("x-real-ip") ||
  (request.headers.get("x-forwarded-for") || "").split(",")[0].trim() ||
  "sem-ip";

// A senha do painel é conferida no backend contra um hash PBKDF2 (nunca fica no código do site).
export const Route = createFileRoute("/api/admin/login")({
  server: {
    handlers: {
      POST: async ({ request, context }) => {
        const payload = await request.json().catch(() => ({}));
        const password = typeof payload?.password === "string" ? payload.password : "";
        if (!password || password.length > 200) {
          return json({ error: "Digite a senha administrativa." }, 400);
        }

        const base44 = context.getBase44().asServiceRole;
        const identifier = await hashIdentifier(clientIp(request));
        const now = Date.now();

        const attempt = firstRecord(await base44.entities.AdminLoginAttempt.filter({ identifier }));

        if (attempt?.locked_until && new Date(attempt.locked_until).getTime() > now) {
          const minutes = Math.max(1, Math.ceil((new Date(attempt.locked_until).getTime() - now) / 60000));
          return json({ error: `Muitas tentativas. Tente novamente em ${minutes} min.`, locked: true }, 429);
        }

        const credential = firstRecord(await base44.entities.AdminCredential.list({ limit: 1 }));
        if (!credential?.password_hash) {
          console.log("admin login: senha administrativa não configurada");
          return json({ error: "Senha administrativa não configurada." }, 503);
        }

        if (await checkPassword(password, credential.password_hash)) {
          const patch = { failures: 0, locked_until: "", last_attempt: new Date(now).toISOString() };
          if (attempt) await base44.entities.AdminLoginAttempt.update(attempt.id, patch);
          else await base44.entities.AdminLoginAttempt.create({ identifier, ...patch });

          return json({ token: await createSessionToken() });
        }

        const failures = (attempt?.failures || 0) + 1;
        const lockedUntil = failures >= MAX_FAILURES ? new Date(now + LOCK_MINUTES * 60000).toISOString() : "";
        const patch = { failures, locked_until: lockedUntil, last_attempt: new Date(now).toISOString() };

        if (attempt) await base44.entities.AdminLoginAttempt.update(attempt.id, patch);
        else await base44.entities.AdminLoginAttempt.create({ identifier, ...patch });

        if (lockedUntil) {
          return json({ error: `Muitas tentativas. Bloqueado por ${LOCK_MINUTES} minutos.`, locked: true }, 429);
        }
        return json({ error: "Senha incorreta.", remaining: MAX_FAILURES - failures }, 401);
      },
    },
  },
});