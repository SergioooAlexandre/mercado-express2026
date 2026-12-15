import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, Expand, Leaf, Minimize, Store, Wifi, WifiOff } from "lucide-react";
import { toast } from "sonner";
import { Image } from "@/components/ui/image";

export default function PosHeader({ session, settings, onExit }) {
  const [now, setNow] = useState(() => new Date());
  const [online, setOnline] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    setOnline(navigator.onLine);
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);

  useEffect(() => {
    const handler = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", handler);
    return () => document.removeEventListener("fullscreenchange", handler);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      toast.error("O navegador não permitiu entrar em tela cheia.");
    }
  };

  const clock = now.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZone: "America/Sao_Paulo",
  });
  const today = now.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "America/Sao_Paulo",
  });

  return (
    <header className="border-b border-white/10 bg-[#0b1a14]/95 px-3 py-2.5 backdrop-blur sm:px-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2.5">
          <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-xl bg-[#0F4C36] text-[#fcfbf8]">
            {settings?.logo_url ? (
              <Image src={settings.logo_url} alt={settings.store_name} fittingType="fit" className="h-full w-full object-contain p-1" />
            ) : (
              <Leaf className="h-5 w-5" strokeWidth={1.8} />
            )}
          </span>
          <div className="leading-tight">
            <p className="font-heading text-sm font-semibold tracking-tight">
              {settings?.store_name || "MERCADO EXPRESS"}
            </p>
            <p className="flex items-center gap-1 text-[10px] uppercase tracking-[0.18em] text-white/40">
              <Store className="h-3 w-3" /> Caixa 01
            </p>
          </div>
        </div>

        <div className="hidden items-center gap-4 border-l border-white/10 pl-4 lg:flex">
          <div className="leading-tight">
            <p className="text-[10px] uppercase tracking-[0.16em] text-white/40">Operador</p>
            <p className="text-sm font-medium">{session?.operator_name || "—"}</p>
          </div>
          <div className="leading-tight">
            <p className="text-[10px] uppercase tracking-[0.16em] text-white/40">Sessão</p>
            <p className="text-sm font-medium">
              {session ? `#${session.id.slice(-6).toUpperCase()}` : "—"}
            </p>
          </div>
        </div>

        <div className="ml-auto flex items-center gap-2">
          <div className="hidden text-right leading-tight sm:block">
            <p className="font-heading text-lg font-semibold tabular-nums">{clock}</p>
            <p className="text-[10px] uppercase tracking-[0.16em] text-white/40">{today}</p>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold ${
              session ? "bg-emerald-500/15 text-emerald-300" : "bg-white/10 text-white/60"
            }`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${session ? "bg-emerald-400" : "bg-white/40"}`} />
            {session ? "Caixa aberto" : "Caixa fechado"}
          </span>

          <span
            title={online ? "Conectado" : "Sem conexão"}
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[11px] font-medium ${
              online ? "bg-white/5 text-white/60" : "bg-amber-500/15 text-amber-300"
            }`}
          >
            {online ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{online ? "Online" : "Offline"}</span>
          </span>

          <button
            type="button"
            onClick={toggleFullscreen}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#E65A28] px-3 py-2 text-[11px] font-semibold text-white transition hover:bg-[#d24f21]"
          >
            {fullscreen ? <Minimize className="h-3.5 w-3.5" /> : <Expand className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{fullscreen ? "Sair da tela cheia" : "Tela cheia"}</span>
          </button>

          {onExit ? (
            <button
              type="button"
              onClick={onExit}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 px-3 py-2 text-[11px] font-semibold text-white/70 transition hover:bg-white/5 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Sair
            </button>
          ) : (
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 px-3 py-2 text-[11px] font-semibold text-white/70 transition hover:bg-white/5 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Sair
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}