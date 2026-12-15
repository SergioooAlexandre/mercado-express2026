import { createFileRoute } from "@tanstack/react-router";
import { checkPassword, hashPassword, isValidAdminRequest, passwordProblem } from "@/lib/admin-auth.server";

const json = (body, status = 200) => Response.json(body, { status });
const firstRecord = (result) => (Array.isArray(result) ? result : result?.items || [])[0];

// Troca da senha administrativa dentro do painel (exige a senha atual).
export const Route = createFileRoute("/api/admin/password")({
  server: {
    handlers: {
      POST: async ({ request, context }) => {
        if (!(await isValidAdminRequest(request))) {
          return json({ error: "Sessão expirada. Entre novamente com a senha do painel." }, 401);
        }

        const body = await request.json().catch(() => ({}));
        const current = typeof body?.current_password === "string" ? body.current_password : "";
        const next = typeof body?.new_password === "string" ? body.new_password : "";

        if (!current) return json({ error: "Informe a senha atual." }, 400);

        const problem = passwordProblem(next);
        if (problem) return json({ error: problem }, 400);

        const base44 = context.getBase44().asServiceRole;
        const credential = firstRecord(await base44.entities.AdminCredential.list({ limit: 1 }));
        if (!credential?.password_hash) {
          return json({ error: "Senha administrativa não configurada." }, 503);
        }

        if (!(await checkPassword(current, credential.password_hash))) {
          return json({ error: "A senha atual está incorreta." }, 400);
        }

        if (await checkPassword(next, credential.password_hash)) {
          return json({ error: "A nova senha precisa ser diferente da atual." }, 400);
        }

        await base44.entities.AdminCredential.update(credential.id, {
          password_hash: await hashPassword(next),
          changed_at: new Date().toISOString(),
          updated_by: "Painel administrativo",
        });

        return json({ ok: true });
      },
    },
  },
});