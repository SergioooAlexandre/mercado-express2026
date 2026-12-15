import { Clock, MapPin, Truck } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { brl } from "@/lib/format";

export default function StoreInfoDialog({ settings, open, onOpenChange }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">Entrega e retirada</DialogTitle>
          <DialogDescription>
            Consulte as áreas atendidas, taxas e horários da loja.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 text-sm">
          <div className="flex gap-3 rounded-2xl bg-cream p-4">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
            <div>
              <p className="font-medium">{settings.address}</p>
              <p className="text-muted-foreground">CEP {settings.cep}</p>
            </div>
          </div>

          <div className="flex gap-3">
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
            <div>
              <p className="font-medium">Horário de funcionamento</p>
              <p className="text-muted-foreground">{settings.hours}</p>
            </div>
          </div>

          <div className="flex gap-3">
            <Truck className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
            <div className="flex-1">
              <p className="font-medium">Bairros atendidos</p>
              <p className="text-muted-foreground">
                Taxa padrão {brl(settings.delivery_fee_cents)} · entrega em {settings.delivery_estimate}
                {settings.free_delivery_above_cents > 0
                  ? ` · grátis acima de ${brl(settings.free_delivery_above_cents)}`
                  : ""}
              </p>
              <ul className="mt-3 divide-y divide-black/5 rounded-xl border border-black/5">
                {(settings.neighborhoods || []).map((hood) => (
                  <li key={hood.name} className="flex items-center justify-between px-3 py-2">
                    <span>{hood.name}</span>
                    <span className="font-medium text-brand">{brl(hood.fee_cents)}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-muted-foreground">
                Seu bairro não está na lista? Fale com a loja pelo WhatsApp para confirmar a entrega.
              </p>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}