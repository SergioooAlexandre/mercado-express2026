import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Loader2, ScanBarcode } from "lucide-react";
import { toast } from "sonner";
import { base44Admin as base44 } from "@/lib/admin-db";
import { requireAdminSession } from "@/lib/admin-guard";
import PosHeader from "@/components/pdv/PosHeader";
import ProductPicker from "@/components/pdv/ProductPicker";
import SaleTable from "@/components/pdv/SaleTable";
import SummaryPanel from "@/components/pdv/SummaryPanel";
import PaymentDialog from "@/components/pdv/PaymentDialog";
import ChargeDialog from "@/components/pdv/ChargeDialog";
import ReceiptDialog from "@/components/pdv/ReceiptDialog";
import OpenSessionDialog from "@/components/pdv/OpenSessionDialog";
import CloseSessionDialog from "@/components/pdv/CloseSessionDialog";
import CashMovementDialog from "@/components/pdv/CashMovementDialog";
import CustomerDialog from "@/components/pdv/CustomerDialog";
import DiscountDialog from "@/components/pdv/DiscountDialog";
import ManualProductDialog from "@/components/pdv/ManualProductDialog";
import { listAllProducts, pageItems } from "@/lib/admin-api";
import { getIntegrationState } from "@/lib/payments-client";
import { isPixPayload, useBarcodeScanner } from "@/lib/useBarcodeScanner";
import { useCategories, useSettings } from "@/lib/queries";
import { brl, isFractional } from "@/lib/format";
import { createPosSale, newRequestId, saleTotal } from "@/lib/pdv";

export const Route = createFileRoute("/pdv")({
  ssr: false,
  beforeLoad: () => requireAdminSession(),
  head: () => ({ meta: [{ title: "Caixa — MERCADO EXPRESS" }] }),
  component: PdvRoute,
});

const round3 = (value) => Math.round(value * 1000) / 1000;
const cartKey = (sessionId) => `mx-pdv-cart-${sessionId}`;

const loadOpenSession = async () => {
  const items = pageItems(
    await base44.entities.CashSession.filter({ status: "aberta" }, { sort: "-created_date", limit: 1 }),
  );
  return items[0] || null;
};

function PdvRoute() {
  return <PdvScreen />;
}

function PdvScreen() {
  const navigate = useNavigate();
  const settings = useSettings();
  const categories = useCategories();
  const searchRef = useRef(null);

  const [products, setProducts] = useState([]);
  const [session, setSession] = useState(null);
  const [items, setItems] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [customer, setCustomer] = useState({ name: "", phone: "" });
  const [lastSale, setLastSale] = useState(null);
  const [receipt, setReceipt] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [paymentOpen, setPaymentOpen] = useState(false);
  const [customerOpen, setCustomerOpen] = useState(false);
  const [discountOpen, setDiscountOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [openOpen, setOpenOpen] = useState(false);
  const [closeOpen, setCloseOpen] = useState(false);
  const [cashOpen, setCashOpen] = useState(false);
  const [charge, setCharge] = useState(null);
  const [terminal, setTerminal] = useState({ ready: false, label: "", pixReady: false });

  const total = saleTotal(items);
  const discount = items.reduce((sum, item) => sum + (item.discount_cents || 0), 0);
  const selectedItem = items.find((item) => item.product_id === selectedId) || null;

  useEffect(() => {
    let active = true;
    Promise.all([listAllProducts(), loadOpenSession()])
      .then(([productList, openSession]) => {
        if (!active) return;
        setProducts(productList);
        setSession(openSession);
        if (!openSession) return;
        try {
          const raw = window.localStorage.getItem(cartKey(openSession.id));
          if (!raw) return;
          const saved = JSON.parse(raw);
          const restored = (saved.items || [])
            .map((item) => {
              const product = productList.find((entry) => entry.id === item.product_id);
              if (!product) return null;
              const stock = Number(product.stock) || 0;
              const quantity = Math.min(Number(item.quantity) || 0, stock);
              if (!(quantity > 0)) return null;
              return {
                product_id: product.id,
                name: product.name,
                barcode: product.barcode || "",
                unit: product.unit || "un",
                stock,
                quantity,
                unit_price_cents: product.promo_price_cents ?? product.price_cents ?? 0,
                discount_cents: Math.min(Number(item.discount_cents) || 0, Math.round((product.promo_price_cents ?? product.price_cents ?? 0) * quantity)),
              };
            })
            .filter(Boolean);
          setItems(restored);
          if (saved.customer?.name || saved.customer?.phone) setCustomer(saved.customer);
        } catch {
          /* carrinho salvo inválido é ignorado */
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!session?.id) return;
    try {
      window.localStorage.setItem(cartKey(session.id), JSON.stringify({ items, customer }));
    } catch {
      /* armazenamento indisponível */
    }
  }, [items, customer, session?.id]);

  const refreshProducts = () => listAllProducts().then(setProducts);

  const clearCart = () => {
    setItems([]);
    setSelectedId(null);
    setCustomer({ name: "", phone: "" });
    if (session?.id) {
      try {
        window.localStorage.removeItem(cartKey(session.id));
      } catch {
        /* armazenamento indisponível */
      }
    }
  };

  useEffect(() => {
    let active = true;
    getIntegrationState()
      .then((data) => {
        if (!active) return;
        setTerminal({
          ready: Boolean(data?.ready),
          label: data?.activeTerminal?.label || data?.activeTerminal?.device_id || "",
          pixReady: Boolean(data?.ready),
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const addProduct = (product, quantity = 1) => {
    const stock = Number(product.stock) || 0;
    if (stock <= 0) {
      toast.error(`${product.name} está sem estoque.`);
      return;
    }
    setItems((prev) => {
      const existing = prev.find((item) => item.product_id === product.id);
      if (existing) {
        const next = Math.min(round3(existing.quantity + quantity), stock);
        if (next <= existing.quantity) {
          toast.error("Quantidade acima do estoque disponível.");
          return prev;
        }
        return prev.map((item) =>
          item.product_id === product.id ? { ...item, quantity: next } : item,
        );
      }
      return [
        ...prev,
        {
          product_id: product.id,
          name: product.name,
          barcode: product.barcode || "",
          unit: product.unit || "un",
          stock,
          quantity: Math.min(quantity, stock),
          unit_price_cents: product.promo_price_cents ?? product.price_cents ?? 0,
          discount_cents: 0,
        },
      ];
    });
    setSelectedId(product.id);
    searchRef.current?.focus();
  };

  // Leitor USB HID: continua lendo mesmo sem o campo de busca em foco.
  const handleScan = (code) => {
    if (isPixPayload(code)) {
      toast.info("QR Code Pix detectado. Use a forma de pagamento Pix.");
      return;
    }
    const found = products.find(
      (product) => (product.barcode || "").trim() === code || String(product.id) === code,
    );
    if (!found) {
      toast.error(`Código ${code} não cadastrado no catálogo.`);
      return;
    }
    addProduct(found, 1);
  };

  useBarcodeScanner({
    onScan: handleScan,
    enabled: !paymentOpen && !charge && !receipt && !manualOpen && Boolean(session),
  });

  const removeItem = (productId) => {
    setItems((prev) => prev.filter((item) => item.product_id !== productId));
    setSelectedId((current) => (current === productId ? null : current));
  };

  const stepQty = (item, direction) => {
    const step = isFractional(item.unit) ? 0.5 : 1;
    const next = round3(item.quantity + direction * step);
    if (next <= 0) {
      removeItem(item.product_id);
      return;
    }
    if (next > item.stock) {
      toast.error("Quantidade acima do estoque disponível.");
      return;
    }
    setItems((prev) =>
      prev.map((entry) => (entry.product_id === item.product_id ? { ...entry, quantity: next } : entry)),
    );
  };

  const editQty = (item, raw) => {
    const value = Number(String(raw).replace(",", "."));
    if (!Number.isFinite(value) || value < 0) return;
    setItems((prev) =>
      prev.map((entry) =>
        entry.product_id === item.product_id ? { ...entry, quantity: Math.min(value, entry.stock) } : entry,
      ),
    );
  };

  const applyDiscount = (cents) => {
    if (!selectedItem) return;
    setItems((prev) =>
      prev.map((entry) =>
        entry.product_id === selectedItem.product_id ? { ...entry, discount_cents: cents } : entry,
      ),
    );
    setDiscountOpen(false);
    toast.success(cents > 0 ? "Desconto aplicado" : "Desconto removido");
  };

  const openPayment = () => {
    if (!session) {
      toast.error("Abra o caixa antes de vender.");
      return;
    }
    if (!items.length) {
      toast.error("Adicione produtos à venda.");
      return;
    }
    setPaymentOpen(true);
  };

  const completeCharge = async (transaction) => {
    setCharge(null);
    await finishSale(
      [{ method: transaction.method, amount_cents: transaction.amount_cents }],
      transaction.amount_cents,
      transaction.id,
    );
  };

  const startCharge = (payload) => {
    setPaymentOpen(false);
    setCharge(payload);
  };

  const finishSale = async (payments, received, paymentId) => {
    setBusy(true);
    const snapshot = items;
    try {
      const { sale } = await createPosSale({
        client_request_id: newRequestId(),
        cash_session_id: session?.id || "",
        operator_name: session?.operator_name || "Operador",
        customer_name: customer.name,
        customer_phone: customer.phone,
        items: snapshot.map((item) => ({
          product_id: item.product_id,
          quantity: item.quantity,
          discount_cents: item.discount_cents || 0,
        })),
        payments,
        received_cents: received,
        ...(paymentId ? { payment_id: paymentId } : {}),
      });
      setReceipt({
        sale,
        items: snapshot.map((item) => ({
          id: item.product_id,
          product_name: item.name,
          unit: item.unit,
          quantity: item.quantity,
          unit_price_cents: item.unit_price_cents,
          discount_cents: item.discount_cents || 0,
          total_cents: Math.max(
            0,
            Math.round(item.unit_price_cents * item.quantity) - (item.discount_cents || 0),
          ),
        })),
      });
      setLastSale(sale);
      setPaymentOpen(false);
      clearCart();
      await refreshProducts();
      setSession(await loadOpenSession());
      toast.success(`Venda ${sale.sale_number} concluída · ${brl(sale.total_cents)}`);
      searchRef.current?.focus();
    } catch (error) {
      toast.error(error.message || "Não foi possível concluir a venda.");
    } finally {
      setBusy(false);
    }
  };

  const openSession = async ({ operator_name, opening_amount_cents }) => {
    setBusy(true);
    try {
      const created = await base44.entities.CashSession.create({
        operator_name,
        status: "aberta",
        opened_at: new Date().toISOString(),
        opening_amount_cents,
      });
      await base44.entities.CashMovement.create({
        cash_session_id: created.id,
        type: "abertura",
        amount_cents: opening_amount_cents,
        note: "Abertura de caixa",
        operator_name,
      });
      setSession(created);
      setOpenOpen(false);
      toast.success("Caixa aberto");
      searchRef.current?.focus();
    } catch (error) {
      toast.error(error.message || "Não foi possível abrir o caixa.");
    } finally {
      setBusy(false);
    }
  };

  const closeSession = async (payload) => {
    setBusy(true);
    try {
      await base44.entities.CashSession.update(session.id, {
        ...payload,
        status: "fechada",
        closed_at: new Date().toISOString(),
      });
      await base44.entities.CashMovement.create({
        cash_session_id: session.id,
        type: "fechamento",
        amount_cents: payload.counted_amount_cents,
        note: payload.notes || "Fechamento de caixa",
        operator_name: session.operator_name,
      });
      clearCart();
      setSession(null);
      setCloseOpen(false);
      toast.success("Caixa fechado");
    } catch (error) {
      toast.error(error.message || "Não foi possível fechar o caixa.");
    } finally {
      setBusy(false);
    }
  };

  const moveCash = async ({ type, amount_cents, note }) => {
    setBusy(true);
    try {
      await base44.entities.CashMovement.create({
        cash_session_id: session.id,
        type,
        amount_cents,
        note,
        operator_name: session.operator_name,
      });
      const patch =
        type === "retirada"
          ? { withdrawals_cents: (session.withdrawals_cents || 0) + amount_cents }
          : { reinforcements_cents: (session.reinforcements_cents || 0) + amount_cents };
      await base44.entities.CashSession.update(session.id, patch);
      setSession({ ...session, ...patch });
      setCashOpen(false);
      toast.success(type === "retirada" ? "Retirada registrada" : "Reforço registrado");
    } catch (error) {
      toast.error(error.message || "Não foi possível registrar a movimentação.");
    } finally {
      setBusy(false);
    }
  };

  const confirmClear = () => {
    if (!items.length) return;
    if (window.confirm("Limpar todos os itens da venda?")) clearCart();
  };

  const confirmCancel = () => {
    if (!items.length) return;
    if (window.confirm("Cancelar esta venda e descartar todos os itens?")) {
      clearCart();
      toast.success("Venda cancelada");
    }
  };

  useEffect(() => {
    const dialogOpen =
      paymentOpen || customerOpen || discountOpen || manualOpen || openOpen || closeOpen || cashOpen || Boolean(receipt);

    const handler = (event) => {
      const key = event.key;
      if (!key.startsWith("F") || key === "F5" || key === "F12") return;

      if (key === "F2") {
        event.preventDefault();
        searchRef.current?.focus();
        return;
      }
      if (dialogOpen) return;

      if (key === "F3") {
        event.preventDefault();
        setCustomerOpen(true);
      } else if (key === "F4") {
        event.preventDefault();
        openPayment();
      } else if (key === "F6") {
        event.preventDefault();
        if (selectedItem) setDiscountOpen(true);
        else toast.error("Selecione um item para aplicar desconto.");
      } else if (key === "F8") {
        event.preventDefault();
        openPayment();
      } else if (key === "F9") {
        event.preventDefault();
        if (selectedItem) removeItem(selectedItem.product_id);
      } else if (key === "F10") {
        event.preventDefault();
        toast.info("Gaveta de dinheiro: nenhuma integração de hardware configurada.");
      }
    };

    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  });

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#08150f] text-[#eaf3ef]">
        <p className="flex items-center gap-2 text-sm text-white/50">
          <Loader2 className="h-4 w-4 animate-spin" /> Preparando o caixa...
        </p>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#08150f] text-[#eaf3ef] lg:h-screen lg:overflow-hidden">
      <PosHeader
        session={session}
        settings={settings}
        onExit={() => navigate({ to: "/dashboard" })}
      />

      {!session ? (
        <div className="grid flex-1 place-items-center px-4 py-14">
          <div className="w-full max-w-md rounded-3xl border border-white/10 bg-[#0e2119] p-8 text-center">
            <ScanBarcode className="mx-auto h-10 w-10 text-[#E65A28]" />
            <h2 className="mt-3 font-heading text-xl font-semibold">Caixa fechado</h2>
            <p className="mt-1 text-sm text-white/50">
              Abra o caixa com o nome do operador e o fundo de troco para começar a vender.
            </p>
            <button
              type="button"
              onClick={() => setOpenOpen(true)}
              className="mt-5 w-full rounded-xl bg-[#E65A28] py-3.5 text-sm font-bold uppercase tracking-wide text-white transition hover:bg-[#d24f21]"
            >
              Abrir caixa
            </button>
            <Link to="/dashboard" className="mt-3 inline-block text-xs text-white/40 hover:text-white">
              Voltar ao painel
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid min-h-0 flex-1 gap-3 p-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)_318px]">
          <ProductPicker
            products={products.filter((product) => product.active !== false)}
            categories={categories}
            onAdd={addProduct}
            onManual={() => setManualOpen(true)}
            inputRef={searchRef}
          />
          <SaleTable
            items={items}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onStep={stepQty}
            onRemove={removeItem}
            onEditQty={editQty}
          />
          <SummaryPanel
            items={items}
            total={total}
            discount={discount}
            customer={customer}
            lastSale={lastSale}
            onFinish={openPayment}
            onClear={confirmClear}
            onCancel={confirmCancel}
            onCash={() => setCashOpen(true)}
            onCloseSession={() => setCloseOpen(true)}
            busy={busy}
            session={session}
          />
        </div>
      )}

      <PaymentDialog
        open={paymentOpen}
        onOpenChange={setPaymentOpen}
        total={total}
        onConfirm={finishSale}
        onCharge={startCharge}
        busy={busy}
        terminalReady={terminal.ready}
        terminalLabel={terminal.label}
        pixReady={terminal.pixReady}
      />
      <ChargeDialog
        open={Boolean(charge)}
        method={charge?.method}
        installments={charge?.installments || 1}
        amount={total}
        cashSessionId={session?.id}
        operatorName={session?.operator_name}
        onApproved={completeCharge}
        onClose={() => setCharge(null)}
      />
      <ReceiptDialog
        open={Boolean(receipt)}
        onOpenChange={(value) => !value && setReceipt(null)}
        sale={receipt?.sale}
        items={receipt?.items || []}
        settings={settings}
      />
      <CustomerDialog
        open={customerOpen}
        onOpenChange={setCustomerOpen}
        customer={customer}
        onConfirm={(value) => {
          setCustomer(value);
          setCustomerOpen(false);
        }}
      />
      <DiscountDialog
        open={discountOpen}
        onOpenChange={setDiscountOpen}
        item={selectedItem}
        onConfirm={applyDiscount}
      />
      <ManualProductDialog
        open={manualOpen}
        onOpenChange={setManualOpen}
        products={products}
        onAdd={(product, quantity) => {
          addProduct(product, quantity);
          setManualOpen(false);
        }}
      />
      <OpenSessionDialog
        open={openOpen}
        onOpenChange={setOpenOpen}
        operator={session?.operator_name || ""}
        onConfirm={openSession}
        busy={busy}
      />
      <CloseSessionDialog
        open={closeOpen}
        onOpenChange={setCloseOpen}
        session={session}
        onConfirm={closeSession}
        busy={busy}
      />
      <CashMovementDialog open={cashOpen} onOpenChange={setCashOpen} onConfirm={moveCash} busy={busy} />
    </div>
  );
}