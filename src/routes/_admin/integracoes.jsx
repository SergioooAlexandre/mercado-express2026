import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Cable, CreditCard, Smartphone } from "lucide-react";

export const Route = createFileRoute("/_admin/integracoes")({
  head: () => ({ meta: [{ title: "Integrações — MERCADO EXPRESS" }] }),
  component: IntegrationsPage,
});

const PROVIDERS = [
  {
    to: "/integracoes/mercado-pago-point",
    name: "Mercado Pago Point",
    description: "Maquininha Point, Pix e conciliação de pagamentos do PDV.",
    icon: CreditCard,
    state: "Estrutura pronta",
  },
];

function IntegrationsPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-heading text-2xl font-semibold tracking-tight">Integrações</h1>
        <p className="text-sm text-muted-foreground">
          Serviços externos conectados ao painel e ao ponto de venda.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {PROVIDERS.map((provider) => (
          <Link
            key={provider.to}
            to={provider.to}
            className="group rounded-2xl border border-black/5 bg-white p-5 transition hover:border-[#0F4C36]/30"
          >
            <div className="flex items-start justify-between">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-[#0F4C36]/10 text-[#0F4C36]">
                <provider.icon className="h-5 w-5" />
              </span>
              <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-amber-700">
                Não configurado
              </span>
            </div>
            <p className="mt-3 font-heading text-base font-semibold">{provider.name}</p>
            <p className="mt-1 text-xs text-muted-foreground">{provider.description}</p>
            <p className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-[#0F4C36]">
              Abrir configuração <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
            </p>
          </Link>
        ))}

        <div className="rounded-2xl border border-dashed border-black/10 bg-white/60 p-5">
          <div className="flex items-start justify-between">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-black/5 text-muted-foreground">
              <Smartphone className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-3 font-heading text-base font-semibold text-muted-foreground">
            Outros provedores
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            A estrutura de pagamentos é independente por provedor. Novos terminais podem ser
            adicionados sem alterar o PDV.
          </p>
        </div>
      </div>

      <div className="flex items-start gap-3 rounded-2xl border border-black/5 bg-white p-5 text-xs text-muted-foreground">
        <Cable className="mt-0.5 h-4 w-4 shrink-0 text-[#0F4C36]" />
        <p>
          Enquanto a integração não estiver conectada, o PDV continua funcionando com dinheiro, Pix
          manual e cartão fora da maquininha. Nenhuma cobrança é simulada.
        </p>
      </div>
    </div>
  );
}