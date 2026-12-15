import { useEffect, useState } from "react";
import { Banknote, CreditCard, LayoutGrid, Loader2, Plus, QrCode, Trash2, Wifi } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { brl } from "@/lib/format";
import { centsToInput, inputToCents } from "@/lib/admin-api";
import { PAYMENT_METHODS } from "@/lib/pdv";

const ICONS = { dinheiro: Banknote, pix: QrCode, debito: CreditCard, credito: CreditCard };
const QUICK = [5000, 10000, 20000];
const INSTALLMENTS = [1, 2, 3, 4, 5, 6, 10, 12];

export default function PaymentDialog({
  open,
  onOpenChange,
  total,
  onConfirm,
  onCharge,
  busy,
  terminalReady = false,
  terminalLabel = "",
  pixReady = false,
}) {
  const [mode, setMode] = useState("dinheiro");
  const [received, setReceived] = useState("");
  const [installments, setInstallments] = useState(1);
  const [rows, setRows] = useState([{ method: "dinheiro", amount: "" }]);

  useEffect(() => {
    if (!open) return;
    setMode("dinheiro");
    setInstallments(1);
    setReceived(centsToInput(total));
    setRows([
      { method: "dinheiro", amount: centsToInput(total) },
      { method: "pix", amount: "" },
    ]);
  }, [open, total]);

  const splitRows = rows
    .map((row) => ({ method: row.method, amount_cents: inputToCents(row.amount) }))
    .filter((row) => row.amount_cents > 0);
  const splitTotal = splitRows.reduce((sum, row) => sum + row.amount_cents, 0);
  const splitRemaining = total - splitTotal;

  const receivedCents = inputToCents(received);
  const change = Math.max(0, receivedCents - total);
  const singleValid = mode !== "dinheiro" || receivedCents >= total;
  // Com a integração ativa, cartão e Pix exigem cobrança confirmada pelo Mercado Pago:
  // não podem ser registrados como valor "manual" dentro de um pagamento dividido.
  const splitHasIntegrated = rows.some((row) => {
    if (inputToCents(row.amount) <= 0) return false;
    if (row.method === "debito" || row.method === "credito") return terminalReady;
    if (row.method === "pix") return pixReady;
    return false;
  });
  const splitValid = splitRows.length > 0 && splitRemaining === 0 && !splitHasIntegrated;

  const integrated =
    mode === "debito" || mode === "credito" ? terminalReady : mode === "pix" ? pixReady : false;
  const installmentValue = Math.floor(total / Math.max(1, installments));

  const confirm = () => {
    if (mode === "dividido") {
      if (!splitValid) return;
      onConfirm(splitRows, total);
      return;
    }
    if (integrated) {
      onCharge?.({ method: mode, installments: mode === "credito" ? installments : 1 });
      return;
    }
    if (!singleValid) return;
    onConfirm([{ method: mode, amount_cents: total }], mode === "dinheiro" ? receivedCents : total);
  };

  const confirmLabel = integrated
    ? mode === "pix"
      ? "Gerar QR Code Pix"
      : "Cobrar na maquininha"
    : "Confirmar venda";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[94vh] overflow-y-auto border-white/10 bg-[#0e2119] text-[#eaf3ef] sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-heading text-lg text-white">Finalizar venda</DialogTitle>
        </DialogHeader>

        <div className="rounded-2xl bg-[#08150f] px-4 py-3">
          <p className="text-[10px] uppercase tracking-[0.2em] text-white/40">Total a pagar</p>
          <p className="font-heading text-4xl font-semibold leading-tight text-[#7fd6b0] tabular-nums">
            {brl(total)}
          </p>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          {PAYMENT_METHODS.map((method) => {
            const Icon = ICONS[method.value] || Banknote;
            const linked =
              method.value === "debito" || method.value === "credito"
                ? terminalReady
                : method.value === "pix"
                  ? pixReady
                  : false;
            return (
              <button
                key={method.value}
                type="button"
                onClick={() => {
                  setMode(method.value);
                  setReceived(centsToInput(total));
                }}
                className={`flex items-center gap-2 rounded-xl border px-3 py-3 text-sm font-medium transition ${
                  mode === method.value
                    ? "border-[#E65A28] bg-[#E65A28]/15 text-white"
                    : "border-white/10 text-white/60 hover:bg-white/5 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="flex-1 text-left">{method.label}</span>
                {linked && <Wifi className="h-3.5 w-3.5 text-emerald-300" />}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMode("dividido")}
            className={`col-span-2 flex items-center justify-center gap-2 rounded-xl border px-3 py-3 text-sm font-medium transition ${
              mode === "dividido"
                ? "border-[#E65A28] bg-[#E65A28]/15 text-white"
                : "border-white/10 text-white/60 hover:bg-white/5 hover:text-white"
            }`}
          >
            <LayoutGrid className="h-4 w-4" /> Dividir entre formas de pagamento
          </button>
        </div>

        {(mode === "debito" || mode === "credito" || mode === "pix") && (
          <div className="mt-3 rounded-xl border border-white/10 px-3 py-2.5 text-[11px] leading-relaxed text-white/50">
            {integrated ? (
              <span className="text-emerald-300">
                Integração Mercado Pago ativa
                {mode !== "pix" && terminalLabel ? ` · ${terminalLabel}` : ""}. A venda só é concluída após a
                confirmação do pagamento.
              </span>
            ) : (
              <span>
                <strong className="text-white/70">Mercado Pago Point: preparado para integração.</strong>{" "}
                {mode === "pix"
                  ? "O QR Code será gerado pelo Mercado Pago quando a conta estiver conectada; por enquanto o Pix é apenas registrado na venda."
                  : "A maquininha será cobrada automaticamente quando a conta estiver conectada; por enquanto o cartão é apenas registrado na venda."}{" "}
                Configure em Integrações &gt; Mercado Pago Point.
              </span>
            )}
          </div>
        )}

        {mode === "credito" && integrated && (
          <div className="mt-3">
            <span className="mb-1 block text-xs font-medium text-white/50">Parcelas</span>
            <select
              value={installments}
              onChange={(event) => setInstallments(Number(event.target.value))}
              className="h-11 w-full rounded-xl border border-white/10 bg-[#08150f] px-3 text-sm text-white outline-none"
            >
              {INSTALLMENTS.map((count) => (
                <option key={count} value={count} className="text-black">
                  {count}x de {brl(Math.floor(total / count))}
                </option>
              ))}
            </select>
            {installmentValue < 500 && (
              <p className="mt-1 text-[11px] text-amber-300">
                Parcelas abaixo de R$ 5,00 podem ser cobradas à vista pelo terminal.
              </p>
            )}
          </div>
        )}

        {mode === "dinheiro" && (
          <div className="mt-4 space-y-3">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-white/50">Valor recebido (R$)</span>
              <input
                value={received}
                onChange={(event) => setReceived(event.target.value)}
                inputMode="decimal"
                autoFocus
                className="h-12 w-full rounded-xl border border-white/10 bg-[#08150f] px-3 text-lg text-white outline-none focus:border-[#E65A28]"
              />
            </label>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setReceived(centsToInput(total))}
                className="rounded-lg border border-white/10 px-2.5 py-1.5 text-[11px] text-white/60 hover:text-white"
              >
                Valor exato
              </button>
              {QUICK.filter((value) => value >= total).map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setReceived(centsToInput(value))}
                  className="rounded-lg border border-white/10 px-2.5 py-1.5 text-[11px] text-white/60 hover:text-white"
                >
                  {brl(value)}
                </button>
              ))}
            </div>
            <div className="flex items-center justify-between rounded-xl bg-[#08150f] px-3 py-2.5">
              <span className="text-xs uppercase tracking-widest text-white/40">Troco</span>
              <span className="font-heading text-2xl font-semibold text-[#7fd6b0] tabular-nums">{brl(change)}</span>
            </div>
          </div>
        )}

        {mode === "dividido" && (
          <div className="mt-4 space-y-2">
            {rows.map((row, index) => (
              <div key={index} className="flex gap-2">
                <select
                  value={row.method}
                  onChange={(event) =>
                    setRows((prev) =>
                      prev.map((item, position) =>
                        position === index ? { ...item, method: event.target.value } : item,
                      ),
                    )
                  }
                  className="h-10 flex-1 rounded-xl border border-white/10 bg-[#08150f] px-2 text-sm text-white outline-none"
                >
                  {PAYMENT_METHODS.map((method) => (
                    <option key={method.value} value={method.value} className="text-black">
                      {method.label}
                    </option>
                  ))}
                </select>
                <input
                  value={row.amount}
                  onChange={(event) =>
                    setRows((prev) =>
                      prev.map((item, position) =>
                        position === index ? { ...item, amount: event.target.value } : item,
                      ),
                    )
                  }
                  placeholder="0,00"
                  inputMode="decimal"
                  className="h-10 w-28 rounded-xl border border-white/10 bg-[#08150f] px-2 text-sm text-white outline-none focus:border-[#E65A28]"
                />
                <button
                  type="button"
                  onClick={() => setRows((prev) => prev.filter((_, position) => position !== index))}
                  aria-label="Remover forma"
                  className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 text-white/40 hover:text-rose-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() => setRows((prev) => [...prev, { method: "credito", amount: "" }])}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#7fd6b0]"
            >
              <Plus className="h-3.5 w-3.5" /> Adicionar forma
            </button>
            <p className={`text-xs ${splitRemaining === 0 ? "text-emerald-300" : "text-amber-300"}`}>
              {splitRemaining === 0
                ? "Valores conferem com o total."
                : splitRemaining > 0
                  ? `Faltam ${brl(splitRemaining)}`
                  : `Excedente de ${brl(-splitRemaining)}`}
            </p>
            {splitHasIntegrated && (
              <p className="text-xs text-rose-300">
                Mercado Pago conectado: cartão e Pix precisam ser cobrados pela maquininha. Use uma forma
                manual no dividido ou finalize o cartão separadamente.
              </p>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={confirm}
          disabled={
            busy ||
            (mode === "dividido" ? !splitValid : integrated ? false : !singleValid)
          }
          className="mt-5 flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#E65A28] font-heading text-base font-bold uppercase tracking-wide text-white transition hover:bg-[#d24f21] disabled:opacity-40"
        >
          {busy && <Loader2 className="h-5 w-5 animate-spin" />}
          {busy ? "Registrando..." : confirmLabel}
        </button>
        <p className="mt-2 text-center text-[11px] text-white/30">
          A baixa no estoque acontece somente depois do pagamento aprovado.
        </p>
      </DialogContent>
    </Dialog>
  );
}