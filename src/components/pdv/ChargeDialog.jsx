import { useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Copy, Loader2, RefreshCw, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { brl } from "@/lib/format";
import { newRequestId } from "@/lib/pdv";
import { STATUS_LABEL, cancelCharge, createCharge, getCharge } from "@/lib/payments-client";

const FINAL = ["approved", "rejected", "canceled", "refunded", "error"];

// Cobrança real: envia para a maquininha Point ou gera o Pix e espera a confirmação do backend.
export default function ChargeDialog({
  open,
  method,
  installments = 1,
  amount,
  cashSessionId,
  operatorName,
  onApproved,
  onClose,
}) {
  const [transaction, setTransaction] = useState(null);
  const [error, setError] = useState("");
  const [starting, setStarting] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const approvedRef = useRef(null);

  approvedRef.current = onApproved;

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    let timer = null;

    setTransaction(null);
    setError("");
    setStarting(true);

    const poll = (id) => {
      timer = setTimeout(async () => {
        try {
          const { transaction: fresh } = await getCharge(id);
          if (cancelled) return;
          setTransaction(fresh);
          if (fresh.status === "approved") {
            approvedRef.current?.(fresh);
            return;
          }
          if (FINAL.includes(fresh.status)) return;
          poll(id);
        } catch {
          if (!cancelled) poll(id);
        }
      }, 2500);
    };

    const start = async () => {
      try {
        const { transaction: created } = await createCharge({
          amount_cents: amount,
          method,
          installments,
          client_request_id: newRequestId(),
          cash_session_id: cashSessionId || "",
          operator_name: operatorName || "Operador",
        });
        if (cancelled) return;
        setTransaction(created);
        if (created.status === "approved") {
          approvedRef.current?.(created);
          return;
        }
        if (!FINAL.includes(created.status)) poll(created.id);
      } catch (requestError) {
        if (!cancelled) setError(requestError.message || "Não foi possível criar a cobrança.");
      } finally {
        if (!cancelled) setStarting(false);
      }
    };

    start();

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [open, method, amount, installments, cashSessionId, operatorName, attempt]);

  const cancel = async () => {
    if (!transaction) return;
    try {
      const { transaction: updated } = await cancelCharge(transaction.id);
      setTransaction(updated);
      toast.success("Cobrança cancelada");
    } catch (cancelError) {
      toast.error(cancelError.message || "Não foi possível cancelar.");
    }
  };

  const copyPix = () => {
    if (!transaction?.qr_code) return;
    navigator.clipboard
      .writeText(transaction.qr_code)
      .then(() => toast.success("Código Pix copiado"))
      .catch(() => toast.error("Não foi possível copiar o código."));
  };

  const status = transaction?.status || "pending";
  const isPix = method === "pix";
  const title = isPix ? "Pix na tela" : "Cobrança na maquininha";

  return (
    <Dialog open={open} onOpenChange={(value) => (!value ? onClose?.() : null)}>
      <DialogContent className="max-h-[94vh] overflow-y-auto border-white/10 bg-[#0e2119] text-[#eaf3ef] sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-heading text-lg text-white">{title}</DialogTitle>
        </DialogHeader>

        <div className="rounded-2xl bg-[#08150f] px-4 py-3 text-center">
          <p className="text-[10px] uppercase tracking-[0.2em] text-white/40">Valor</p>
          <p className="font-heading text-3xl font-semibold text-[#7fd6b0] tabular-nums">{brl(amount)}</p>
          <p className="mt-1 text-[11px] text-white/40">
            {isPix ? "Pix dinâmico via Mercado Pago" : `${installments}x · maquininha Point`}
          </p>
        </div>

        {starting && (
          <div className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-white/5 py-6 text-sm text-white/60">
            <Loader2 className="h-4 w-4 animate-spin" /> Enviando cobrança...
          </div>
        )}

        {error && (
          <div className="mt-4 rounded-xl bg-rose-500/10 px-3 py-3 text-sm text-rose-200">
            <p className="flex items-center gap-2 font-medium">
              <AlertTriangle className="h-4 w-4" /> {error}
            </p>
            <button
              type="button"
              onClick={() => setAttempt((value) => value + 1)}
              className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs text-white/70 hover:text-white"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Tentar novamente
            </button>
          </div>
        )}

        {!starting && !error && transaction && (
          <div className="mt-4 space-y-3">
            {isPix && status !== "approved" && transaction.qr_code_base64 && (
              <div className="rounded-2xl bg-white p-3">
                <img
                  src={`data:image/png;base64,${transaction.qr_code_base64}`}
                  alt="QR Code Pix"
                  className="mx-auto h-52 w-52 object-contain"
                />
              </div>
            )}

            {isPix && status !== "approved" && transaction.qr_code && (
              <button
                type="button"
                onClick={copyPix}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 py-2.5 text-xs font-semibold text-white/80 hover:bg-white/5"
              >
                <Copy className="h-3.5 w-3.5" /> Copiar código Pix (copia e cola)
              </button>
            )}

            <div className="flex items-center justify-between rounded-xl bg-white/5 px-3 py-2.5 text-sm">
              <span className="text-white/50">Situação</span>
              <span
                className={`flex items-center gap-1.5 font-semibold ${
                  status === "approved"
                    ? "text-emerald-300"
                    : status === "rejected" || status === "error"
                      ? "text-rose-300"
                      : "text-amber-300"
                }`}
              >
                {status === "approved" ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : status === "rejected" || status === "error" ? (
                  <XCircle className="h-4 w-4" />
                ) : (
                  <Loader2 className="h-4 w-4 animate-spin" />
                )}
                {STATUS_LABEL[status] || status}
              </span>
            </div>

            {transaction.status_detail && (
              <p className="text-center text-[11px] text-white/40">{transaction.status_detail}</p>
            )}

            {!isPix && ["pending", "in_process"].includes(status) && (
              <p className="text-center text-xs text-white/50">
                Confirme o pagamento na maquininha. A venda só fecha após a aprovação.
              </p>
            )}

            {status === "approved" && (
              <p className="text-center text-xs text-emerald-300">
                Pagamento confirmado. Finalizando a venda...
              </p>
            )}

            {(status === "rejected" || status === "error") && (
              <button
                type="button"
                onClick={() => setAttempt((value) => value + 1)}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#E65A28] py-3 text-sm font-semibold text-white"
              >
                <RefreshCw className="h-4 w-4" /> Nova tentativa
              </button>
            )}

            {!["approved", "refunded"].includes(status) && (
              <button
                type="button"
                onClick={cancel}
                className="w-full rounded-xl border border-white/15 py-2.5 text-xs font-semibold text-white/60 hover:text-white"
              >
                Cancelar cobrança
              </button>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="mt-3 w-full rounded-xl py-2 text-[11px] text-white/40 hover:text-white"
        >
          Fechar
        </button>
      </DialogContent>
    </Dialog>
  );
}