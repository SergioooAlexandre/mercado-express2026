import { Link } from "@tanstack/react-router";
import { Clock, Facebook, Instagram, Leaf, Mail, MapPin, Phone } from "lucide-react";

export default function SiteFooter({ settings, categories = [] }) {
  return (
    <footer className="mt-20 border-t border-black/5 bg-brand text-primary-foreground">
      <div className="mx-container grid gap-10 py-14 md:grid-cols-2 lg:grid-cols-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-primary-foreground/10">
              <Leaf className="h-5 w-5" strokeWidth={1.7} />
            </span>
            <span className="font-heading text-lg font-semibold tracking-tight">{settings.store_name}</span>
          </div>
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-primary-foreground/70">
            {settings.tagline}. Compre hortifruti, açougue, padaria e mercearia com entrega no mesmo dia.
          </p>
          <div className="mt-5 flex gap-2">
            <a
              href={`https://wa.me/${settings.whatsapp}`}
              target="_blank"
              rel="noreferrer"
              aria-label="Falar no WhatsApp"
              className="grid h-10 w-10 place-items-center rounded-full bg-primary-foreground/10 transition hover:bg-primary-foreground/20"
            >
              <Phone className="h-4 w-4" />
            </a>
            <a
              href={settings.instagram}
              target="_blank"
              rel="noreferrer"
              aria-label="Instagram"
              className="grid h-10 w-10 place-items-center rounded-full bg-primary-foreground/10 transition hover:bg-primary-foreground/20"
            >
              <Instagram className="h-4 w-4" />
            </a>
            <a
              href={settings.facebook}
              target="_blank"
              rel="noreferrer"
              aria-label="Facebook"
              className="grid h-10 w-10 place-items-center rounded-full bg-primary-foreground/10 transition hover:bg-primary-foreground/20"
            >
              <Facebook className="h-4 w-4" />
            </a>
          </div>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-primary-foreground/60">
            Categorias
          </h3>
          <ul className="mt-4 grid grid-cols-2 gap-2 text-sm text-primary-foreground/80">
            {categories.slice(0, 10).map((category) => (
              <li key={category.slug}>
                <Link
                  to="/catalogo"
                  search={{ categoria: category.slug }}
                  className="transition hover:text-primary-foreground"
                >
                  {category.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-primary-foreground/60">
            Atendimento
          </h3>
          <ul className="mt-4 space-y-3 text-sm text-primary-foreground/80">
            <li className="flex gap-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                {settings.address}
                <br />
                CEP {settings.cep}
              </span>
            </li>
            <li className="flex gap-2">
              <Clock className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{settings.hours}</span>
            </li>
            <li className="flex gap-2">
              <Phone className="mt-0.5 h-4 w-4 shrink-0" />
              <a href={`https://wa.me/${settings.whatsapp}`} target="_blank" rel="noreferrer">
                {settings.phone_label}
              </a>
            </li>
            <li className="flex gap-2">
              <Mail className="mt-0.5 h-4 w-4 shrink-0" />
              <a href={`mailto:${settings.email}`}>{settings.email}</a>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-primary-foreground/60">
            Como funciona
          </h3>
          <ul className="mt-4 space-y-3 text-sm text-primary-foreground/80">
            <li>Monte seu carrinho e escolha entrega ou retirada.</li>
            <li>Pague com Pix, cartão na entrega ou dinheiro.</li>
            <li>Receba em {settings.delivery_estimate}.</li>
          </ul>
          <p className="mt-5 rounded-xl bg-primary-foreground/5 p-3 text-xs text-primary-foreground/70">
            Pedido mínimo de R$ {(settings.min_order_cents / 100).toFixed(2).replace(".", ",")}.
          </p>
        </div>
      </div>

      <div className="border-t border-primary-foreground/10">
        <div className="mx-container flex flex-col items-center justify-between gap-3 py-5 text-xs text-primary-foreground/60 sm:flex-row">
          <p>
            © {new Date().getFullYear()} {settings.store_name}. Todos os direitos reservados.
          </p>
          <Link
            to="/painel"
            className="text-[11px] text-primary-foreground/40 underline-offset-4 transition hover:text-primary-foreground/80 hover:underline"
          >
            Acesso administrativo
          </Link>
        </div>
      </div>
    </footer>
  );
}