import {
  cancelOrder as mpCancelOrder,
  createOrder as mpCreateOrder,
  createPos,
  createStore,
  getMe,
  getOrder,
  listDevices,
  listPos,
  listStores,
  refundOrder as mpRefundOrder,
  refundPayment as mpRefundPayment,
  setOperatingMode,
} from "./client.server";
import {
  accessTokenFor,
  credentialsState,
  hasCredentials,
  resolveEnvironment,
} from "./auth.server";
import { MpPointError } from "./errors";
import {
  asList,
  buildOrderPayload,
  firstRecord,
  isFinalStatus,
  mapOrder,
  mapPaymentStatus,
  normalizeDevice,
  publicOrder,
} from "./mappers";
import { CAPABILITIES, METHOD_LABELS, PROVIDER } from "./endpoints";

const nowIso = () => new Date().toISOString();

export const pushHistory = (history, status, detail) =>
  [
    ...(Array.isArray(history) ? history : []),
    { at: nowIso(), status, detail: String(detail || "").slice(0, 200) },
  ].slice(-30);

export const audit = async (base44, entry) => {
  await base44.entities.PaymentAuditLogs.create({
    provider: PROVIDER,
    at: nowIso(),
    status: "sucesso",
    ...entry,
  }).catch(() => null);
};

// Configuração é única por app. A leitura nunca cria registro: só o salvamento cria.
const DEFAULT_CONFIGURATION = {
  provider: PROVIDER,
  environment: "teste",
  status: "nao_configurado",
  printer_width: "80",
  print_on_terminal: true,
};

export const loadConfiguration = async (base44) => {
  const rows = asList(await base44.entities.PaymentConfigurations.list({ limit: 1 }));
  return rows[0] || { ...DEFAULT_CONFIGURATION, id: "" };
};

export const saveConfiguration = async (base44, patch) => {
  const current = await loadConfiguration(base44);
  if (current.id) return base44.entities.PaymentConfigurations.update(current.id, patch);
  return base44.entities.PaymentConfigurations.create({ ...DEFAULT_CONFIGURATION, ...patch });
};

const storeAddress = (store) => {
  const address = store?.address || {};
  return {
    address: [address.street_name, address.street_number].filter(Boolean).join(", "),
    city: String(address.city || ""),
    state: String(address.state || ""),
    cep: String(address.zip_code || ""),
  };
};

// Estado completo exibido no painel: nunca devolve tokens.
export const getIntegrationState = async (base44) => {
  const config = await loadConfiguration(base44);
  const environment = resolveEnvironment(config);
  const credentials = credentialsState();
  const terminals = asList(await base44.entities.PaymentTerminals.list({ limit: 100 }));
  const active = terminals.find((terminal) => terminal.active) || null;
  const connected = Boolean(config.status === "conectado" && hasCredentials(config));

  return {
    config: publicOrder(config),
    environment,
    credentials,
    connected,
    ready: Boolean(connected && active && active.operating_mode === "PDV"),
    activeTerminal: active,
    terminals,
    capabilities: CAPABILITIES,
    method_labels: METHOD_LABELS,
  };
};

// Verifica se existe cobrança possível agora. Não simula nada: sem terminal, falha.
export const integrationReady = async (base44, config) => {
  const environment = resolveEnvironment(config);
  if (!hasCredentials(config)) {
    throw new MpPointError(
      `Integração Mercado Pago Point não configurada (${environment}). Adicione o Access Token nos segredos do app.`,
      503,
    );
  }
  const terminals = asList(
    await base44.entities.PaymentTerminals.filter({ active: true }, { limit: 1 }),
  );
  const terminal = terminals[0];
  if (!terminal) {
    throw new MpPointError("Nenhuma maquininha Point associada a este caixa.", 409);
  }
  if (terminal.operating_mode !== "PDV") {
    throw new MpPointError("A maquininha associada precisa estar em modo PDV.", 409);
  }
  return { environment, token: accessTokenFor(config), terminal, config };
};

export const testConnection = async (base44, actor = "painel") => {
  const config = await loadConfiguration(base44);
  const environment = resolveEnvironment(config);
  const credentials = credentialsState();

  if (!hasCredentials(config)) {
    await audit(base44, {
      action: "test_connection",
      actor,
      environment,
      status: "erro",
      detail: "Access Token ausente",
    });
    return {
      ok: false,
      environment,
      credentials,
      error: `Access Token de ${environment} não configurado.`,
    };
  }

  try {
    const token = accessTokenFor(config);
    const me = await getMe(token);
    const devices = await listDevices(token);
    const checkedAt = nowIso();

    // Em produção a integração só é marcada como conectada com o segredo do webhook presente.
    const webhookReady = Boolean(credentials.webhook_secret);
    const connected = environment !== "producao" || webhookReady;

    await saveConfiguration(base44, {
      account_id: String(me?.id || ""),
      account_name: [me?.first_name, me?.last_name].filter(Boolean).join(" "),
      account_email: String(me?.email || ""),
      status: connected ? "conectado" : "configurado",
      last_test_at: checkedAt,
      last_test_result: connected
        ? `OK · conta ${me?.id || "-"} · ${devices.length} maquininha(s)`
        : "Credenciais válidas, mas MP_WEBHOOK_SECRET ausente: ativação em produção bloqueada.",
    });

    await audit(base44, {
      action: "test_connection",
      actor,
      environment,
      status: "sucesso",
      detail: `Conta ${me?.id || "-"}`,
    });

    return {
      ok: true,
      environment,
      credentials,
      account_id: String(me?.id || ""),
      account_name: [me?.first_name, me?.last_name].filter(Boolean).join(" "),
      devices: devices.length,
      checked_at: checkedAt,
      connected,
      warning: connected
        ? ""
        : "MP_WEBHOOK_SECRET ausente: a integração não é ativada em produção sem webhook validado.",
    };
  } catch (error) {
    await audit(base44, {
      action: "test_connection",
      actor,
      environment,
      status: "erro",
      detail: error?.message || "falha",
    });
    throw error;
  }
};

export const setupStore = async (base44, { store_name, pos_name } = {}, actor = "painel") => {
  const config = await loadConfiguration(base44);
  const environment = resolveEnvironment(config);
  const token = accessTokenFor(config);
  const me = await getMe(token);
  const userId = String(me?.id || "");

  let stores = await listStores(token, userId);
  if (!stores.length) {
    const created = await createStore(token, userId, {
      name: String(store_name || config.store_name || "Mercado Express").slice(0, 60),
      external_id: `mx-store-${Date.now()}`,
      business_hours: {
        monday: [{ open: "08:00", close: "22:00" }],
        tuesday: [{ open: "08:00", close: "22:00" }],
        wednesday: [{ open: "08:00", close: "22:00" }],
        thursday: [{ open: "08:00", close: "22:00" }],
        friday: [{ open: "08:00", close: "22:00" }],
        saturday: [{ open: "08:00", close: "22:00" }],
        sunday: [{ open: "08:00", close: "14:00" }],
      },
    });
    stores = [created];
  }

  const store = stores[0];
  let posList = await listPos(token, userId);
  if (!posList.length) {
    const createdPos = await createPos(token, userId, {
      name: String(pos_name || config.pos_name || "Caixa 01").slice(0, 60),
      external_id: `mx-pos-${Date.now()}`,
      store_id: String(store?.id || ""),
      category: "PDV",
    });
    posList = [createdPos];
  }
  const pos = posList[0];

  const saved = await saveConfiguration(base44, {
    store_id: String(store?.id || ""),
    store_name: String(store?.name || ""),
    pos_id: String(pos?.id || ""),
    pos_name: String(pos?.name || ""),
  });

  await audit(base44, {
    action: "setup_store",
    actor,
    environment,
    reference: String(store?.id || ""),
    detail: `Loja ${store?.name || "-"} · caixa ${pos?.name || "-"}`,
  });

  return saved;
};

export const syncProvider = async (base44, actor = "painel") => {
  const config = await loadConfiguration(base44);
  const environment = resolveEnvironment(config);
  const token = accessTokenFor(config);
  const me = await getMe(token);
  const userId = String(me?.id || "");
  const syncedAt = nowIso();

  const stores = await listStores(token, userId).catch(() => []);
  const existingStores = asList(await base44.entities.PhysicalStores.list({ limit: 100 }));
  const savedStores = [];
  for (const store of stores) {
    const externalId = String(store?.id || "");
    if (!externalId) continue;
    const payload = {
      name: String(store?.name || "Loja"),
      provider: PROVIDER,
      environment,
      external_store_id: externalId,
      ...storeAddress(store),
      active: true,
      synced_at: syncedAt,
    };
    const match = existingStores.find((row) => row.external_store_id === externalId);
    savedStores.push(
      match
        ? await base44.entities.PhysicalStores.update(match.id, payload)
        : await base44.entities.PhysicalStores.create(payload),
    );
  }

  const posList = await listPos(token, userId).catch(() => []);
  const existingPos = asList(await base44.entities.CashRegisters.list({ limit: 100 }));
  const savedPos = [];
  for (const pos of posList) {
    const externalId = String(pos?.id || "");
    if (!externalId) continue;
    const storeRow = savedStores.find(
      (row) => row.external_store_id === String(pos?.store_id || ""),
    );
    const payload = {
      name: String(pos?.name || "Caixa"),
      provider: PROVIDER,
      environment,
      physical_store_id: storeRow?.id || "",
      external_pos_id: externalId,
      active: true,
      synced_at: syncedAt,
    };
    const match = existingPos.find((row) => row.external_pos_id === externalId);
    savedPos.push(
      match
        ? await base44.entities.CashRegisters.update(match.id, payload)
        : await base44.entities.CashRegisters.create(payload),
    );
  }

  const devices = await listDevices(token);
  const existingDevices = asList(await base44.entities.PaymentTerminals.list({ limit: 100 }));
  const savedDevices = [];
  for (const device of devices) {
    const normalized = normalizeDevice(device, environment);
    if (!normalized.device_id) continue;
    const payload = {
      ...normalized,
      provider: PROVIDER,
      status: "conectado",
      last_sync_at: syncedAt,
    };
    const match = existingDevices.find((row) => row.device_id === normalized.device_id);
    savedDevices.push(
      match
        ? await base44.entities.PaymentTerminals.update(match.id, payload)
        : await base44.entities.PaymentTerminals.create(payload),
    );
  }

  const firstStore = savedStores[0];
  const firstPos = savedPos[0];
  await saveConfiguration(base44, {
    status: "conectado",
    account_id: String(me?.id || ""),
    account_name: [me?.first_name, me?.last_name].filter(Boolean).join(" "),
    account_email: String(me?.email || ""),
    ...(firstStore ? { store_id: firstStore.external_store_id, store_name: firstStore.name } : {}),
    ...(firstPos ? { pos_id: firstPos.external_pos_id, pos_name: firstPos.name } : {}),
    last_sync_at: syncedAt,
  });

  await audit(base44, {
    action: "sync_terminals",
    actor,
    environment,
    detail: `${savedStores.length} loja(s) · ${savedPos.length} caixa(s) · ${savedDevices.length} terminal(is)`,
  });

  return {
    stores: savedStores.length,
    registers: savedPos.length,
    terminals: savedDevices.length,
    synced_at: syncedAt,
  };
};

export const activateTerminal = async (base44, { device_id, label } = {}, actor = "painel") => {
  const deviceId = String(device_id || "").trim();
  if (!deviceId) throw new MpPointError("Informe o identificador do terminal.", 400);

  const config = await loadConfiguration(base44);
  const environment = resolveEnvironment(config);
  const token = accessTokenFor(config);

  const mode = await setOperatingMode(token, deviceId, "PDV").catch(() => null);
  const terminals = asList(await base44.entities.PaymentTerminals.list({ limit: 100 }));

  for (const terminal of terminals) {
    if (terminal.active) {
      await base44.entities.PaymentTerminals.update(terminal.id, { active: false }).catch(() => null);
    }
  }

  const match = terminals.find((terminal) => terminal.device_id === deviceId);
  const payload = {
    device_id: deviceId,
    label: String(label || match?.label || deviceId).slice(0, 60),
    provider: PROVIDER,
    environment,
    operating_mode: String(mode?.operating_mode || "PDV"),
    status: "conectado",
    active: true,
    last_sync_at: nowIso(),
  };

  const saved = match
    ? await base44.entities.PaymentTerminals.update(match.id, payload)
    : await base44.entities.PaymentTerminals.create(payload);

  await saveConfiguration(base44, {
    active_terminal_id: deviceId,
    active_terminal_label: payload.label,
    status: "conectado",
  });

  await audit(base44, {
    action: "activate_terminal",
    actor,
    environment,
    reference: deviceId,
    detail: `Terminal ${payload.label} em modo PDV`,
  });

  return saved;
};

export const disconnect = async (base44, actor = "painel") => {
  const config = await loadConfiguration(base44);
  const environment = resolveEnvironment(config);

  await saveConfiguration(base44, {
    status: "nao_configurado",
    account_id: "",
    account_name: "",
    account_email: "",
    oauth_connected: false,
    oauth_access_token: "",
    oauth_refresh_token: "",
    oauth_scope: "",
    oauth_expires_at: "",
    active_terminal_id: "",
    active_terminal_label: "",
  });

  const terminals = asList(await base44.entities.PaymentTerminals.list({ limit: 100 }));
  for (const terminal of terminals) {
    if (terminal.active) {
      await base44.entities.PaymentTerminals.update(terminal.id, { active: false }).catch(() => null);
    }
  }

  await audit(base44, {
    action: "disconnect",
    actor,
    environment,
    detail: "Integração desconectada no painel",
  });

  return true;
};

const transactionPayload = (order, payment) => ({
  reference: order.reference,
  order_reference: order.reference,
  external_payment_id: payment?.external_payment_id || "",
  provider: PROVIDER,
  environment: order.environment,
  kind: order.method === "pix" ? "pix" : "cartao",
  method: order.method,
  amount_cents: Number(order.amount_cents) || 0,
  installments: Number(order.installments) || 1,
  status: payment?.status || "pending",
  status_detail: payment?.status_detail || order.status_detail || "",
  authorization_code: payment?.authorization_code || "",
  nsu: payment?.nsu || "",
  brand: payment?.brand || "",
  last4: payment?.last4 || "",
  device_id: order.device_id || "",
  terminal_label: order.terminal_label || "",
  cash_session_id: order.cash_session_id || "",
  cash_register_id: order.cash_register_id || "",
  operator_name: order.operator_name || "",
  sale_number: order.sale_number || "",
  paid_at: payment?.status === "approved" ? nowIso() : "",
});

export const createPaymentOrder = async (base44, input = {}) => {
  const amountCents = Math.round(Number(input.amount_cents) || 0);
  const method = String(input.method || "").trim();
  if (!(amountCents > 0)) throw new MpPointError("Valor da cobrança inválido.", 400);
  if (!METHOD_LABELS[method]) throw new MpPointError("Forma de pagamento não suportada.", 400);

  const config = await loadConfiguration(base44);
  const { environment, token, terminal } = await integrationReady(base44, config);

  const reference = String(
    input.client_request_id || `mx-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
  ).slice(0, 64);

  const existing = firstRecord(
    await base44.entities.PaymentOrders.filter({ reference }, { limit: 1 }),
  );
  if (existing) {
    const existingTransaction = firstRecord(
      await base44.entities.PaymentTransactions.filter({ reference }, { limit: 1 }),
    );
    return { order: existing, transaction: existingTransaction };
  }

  const orderRow = await base44.entities.PaymentOrders.create({
    reference,
    provider: PROVIDER,
    environment,
    order_type: "point",
    method,
    installments: method === "credito_parcelado" ? Math.max(2, Number(input.installments) || 2) : 1,
    amount_cents: amountCents,
    currency: "BRL",
    status: "created",
    status_detail: "Ordem criada",
    idempotency_key: reference,
    device_id: terminal.device_id,
    terminal_label: terminal.label || terminal.device_id,
    cash_register_id: String(input.cash_register_id || ""),
    cash_session_id: String(input.cash_session_id || ""),
    operator_name: String(input.operator_name || "Operador").slice(0, 60),
    sale_number: String(input.sale_number || ""),
    customer_name: String(input.customer_name || "").slice(0, 80),
    customer_phone: String(input.customer_phone || "").slice(0, 30),
    history: pushHistory([], "created", "Ordem criada no PDV"),
  });

  let mpOrder = null;
  try {
    mpOrder = await mpCreateOrder(
      token,
      buildOrderPayload({
        amountCents,
        method,
        installments: orderRow.installments,
        reference,
        deviceId: terminal.device_id,
        printOnTerminal: config.print_on_terminal !== false,
      }),
      reference,
    );
  } catch (error) {
    await base44.entities.PaymentOrders.update(orderRow.id, {
      status: "error",
      status_detail: String(error?.message || "Falha ao criar ordem").slice(0, 160),
      history: pushHistory(orderRow.history, "error", error?.message || "falha"),
    }).catch(() => null);
    await audit(base44, {
      action: "order_create",
      actor: String(input.operator_name || "PDV"),
      environment,
      reference,
      status: "erro",
      detail: error?.message || "falha",
    });
    throw error;
  }

  const mapped = mapOrder(mpOrder, environment);
  const updated = await base44.entities.PaymentOrders.update(orderRow.id, {
    status: mapped.status,
    status_detail: mapped.status_detail,
    external_order_id: mapped.external_order_id,
    external_reference: mapped.external_reference || reference,
    qr_code: mapped.qr_code,
    qr_code_base64: mapped.qr_code_base64,
    ticket_url: mapped.ticket_url,
    receipt_url: mapped.receipt_url,
    expires_at: mapped.expires_at,
    history: pushHistory(orderRow.history, mapped.status, mapped.status_detail || "enviada ao terminal"),
  });

  const transaction = await base44.entities.PaymentTransactions.create({
    ...transactionPayload(updated, mapped.payment),
    history: pushHistory([], mapped.payment.status, mapped.status_detail || "aguardando terminal"),
  });

  await audit(base44, {
    action: "order_create",
    actor: String(input.operator_name || "PDV"),
    environment,
    reference,
    detail: `Ordem ${mapped.external_order_id || "-"} · ${METHOD_LABELS[method]} · ${amountCents}`,
  });

  return { order: updated, transaction };
};

const syncFromMpOrder = async (base44, order, transaction, mpOrder) => {
  const mapped = mapOrder(mpOrder, order.environment);
  const statusChanged = mapped.status !== order.status;

  const updatedOrder = await base44.entities.PaymentOrders.update(order.id, {
    status: mapped.status,
    status_detail: mapped.status_detail,
    external_order_id: mapped.external_order_id || order.external_order_id,
    qr_code: mapped.qr_code || order.qr_code,
    qr_code_base64: mapped.qr_code_base64 || order.qr_code_base64,
    ticket_url: mapped.ticket_url || order.ticket_url,
    receipt_url: mapped.receipt_url || order.receipt_url,
    expires_at: mapped.expires_at || order.expires_at,
    paid_at: mapped.paid_at || order.paid_at,
    history: statusChanged
      ? pushHistory(order.history, mapped.status, mapped.status_detail || "")
      : order.history,
  });

  if (!transaction) return { order: updatedOrder, transaction: null };

  const updatedTransaction = await base44.entities.PaymentTransactions.update(transaction.id, {
    external_payment_id: mapped.payment.external_payment_id || transaction.external_payment_id,
    status: mapped.payment.status,
    status_detail: mapped.payment.status_detail || mapped.status_detail,
    authorization_code: mapped.payment.authorization_code || transaction.authorization_code,
    nsu: mapped.payment.nsu || transaction.nsu,
    brand: mapped.payment.brand || transaction.brand,
    last4: mapped.payment.last4 || transaction.last4,
    paid_at: mapped.payment.status === "approved" ? transaction.paid_at || nowIso() : transaction.paid_at,
    history: statusChanged
      ? pushHistory(transaction.history, mapped.payment.status, mapped.payment.status_detail || "")
      : transaction.history,
  });

  return { order: updatedOrder, transaction: updatedTransaction };
};

const findOrderPair = async (base44, key) => {
  const value = String(key || "").trim();
  if (!value) return { order: null, transaction: null };

  let transaction = null;
  try {
    transaction = firstRecord(
      await base44.entities.PaymentTransactions.filter({ id: value }, { limit: 1 }),
    );
  } catch {
    transaction = null;
  }
  if (!transaction) {
    transaction = firstRecord(
      await base44.entities.PaymentTransactions.filter({ reference: value }, { limit: 1 }),
    );
  }

  const reference = transaction?.order_reference || value;
  const order = firstRecord(
    await base44.entities.PaymentOrders.filter({ reference }, { limit: 1 }),
  );

  return { order, transaction };
};

export const refreshPaymentOrder = async (base44, key) => {
  const { order, transaction } = await findOrderPair(base44, key);
  if (!order) throw new MpPointError("Cobrança não encontrada.", 404);
  if (isFinalStatus(order.status) || !order.external_order_id) {
    return { order, transaction };
  }

  const config = await loadConfiguration(base44);
  const token = accessTokenFor(config);
  const mpOrder = await getOrder(token, order.external_order_id);
  return syncFromMpOrder(base44, order, transaction, mpOrder);
};

export const cancelPaymentOrder = async (base44, key, actor = "PDV") => {
  const { order, transaction } = await findOrderPair(base44, key);
  if (!order) throw new MpPointError("Cobrança não encontrada.", 404);
  if (order.status === "approved") {
    throw new MpPointError("Pagamento aprovado não pode ser cancelado. Use estorno.", 409);
  }
  if (["canceled", "refunded"].includes(order.status)) {
    return { order, transaction };
  }

  const config = await loadConfiguration(base44);
  if (order.external_order_id) {
    const token = accessTokenFor(config);
    await mpCancelOrder(token, order.external_order_id, `${order.reference}-cancel`).catch(
      (error) => console.log("mp cancel failed:", error?.message || error),
    );
  }

  const updatedOrder = await base44.entities.PaymentOrders.update(order.id, {
    status: "canceled",
    status_detail: "Cancelada pelo operador",
    canceled_at: nowIso(),
    history: pushHistory(order.history, "canceled", "Cancelada pelo operador"),
  });

  const updatedTransaction = transaction
    ? await base44.entities.PaymentTransactions.update(transaction.id, {
        status: "canceled",
        status_detail: "Cancelada pelo operador",
        history: pushHistory(transaction.history, "canceled", "Cancelada pelo operador"),
      })
    : null;

  await audit(base44, {
    action: "order_cancel",
    actor,
    environment: order.environment,
    reference: order.reference,
    detail: "Cancelamento solicitado no PDV",
  });

  return { order: updatedOrder, transaction: updatedTransaction };
};

export const refundPaymentOrder = async (base44, key, amountCents, actor = "painel") => {
  const { order, transaction } = await findOrderPair(base44, key);
  if (!order) throw new MpPointError("Cobrança não encontrada.", 404);
  if (order.status !== "approved") {
    throw new MpPointError("Só é possível estornar uma cobrança aprovada.", 409);
  }

  const config = await loadConfiguration(base44);
  const token = accessTokenFor(config);
  const amount = Math.round(Number(amountCents) || Number(order.amount_cents));
  const idempotencyKey = `${order.reference}-refund-${amount}`;

  try {
    if (transaction?.external_payment_id) {
      await mpRefundPayment(token, transaction.external_payment_id, amount, idempotencyKey);
    } else if (order.external_order_id) {
      await mpRefundOrder(token, order.external_order_id, amount, idempotencyKey);
    } else {
      throw new MpPointError("Ordem sem identificador no Mercado Pago.", 409);
    }
  } catch (error) {
    await audit(base44, {
      action: "refund",
      actor,
      environment: order.environment,
      reference: order.reference,
      status: "erro",
      detail: error?.message || "falha",
    });
    throw error;
  }

  const refunded = Number(order.refunded_cents || 0) + amount;
  const full = refunded >= Number(order.amount_cents);

  const updatedOrder = await base44.entities.PaymentOrders.update(order.id, {
    refunded_cents: refunded,
    status: full ? "refunded" : order.status,
    status_detail: full ? "Estornado" : "Estorno parcial",
    history: pushHistory(order.history, full ? "refunded" : "approved", `Estorno de ${amount}`),
  });

  const updatedTransaction = transaction
    ? await base44.entities.PaymentTransactions.update(transaction.id, {
        refunded_cents: Number(transaction.refunded_cents || 0) + amount,
        status: full ? "refunded" : transaction.status,
        status_detail: full ? "Estornado" : "Estorno parcial",
        history: pushHistory(transaction.history, full ? "refunded" : "approved", `Estorno de ${amount}`),
      })
    : null;

  await audit(base44, {
    action: "refund",
    actor,
    environment: order.environment,
    reference: order.reference,
    detail: `Estorno de ${amount} centavos`,
  });

  return { order: updatedOrder, transaction: updatedTransaction };
};

export const listPaymentOrders = async (base44, { limit = 40 } = {}) => {
  const orders = asList(
    await base44.entities.PaymentOrders.list({ sort: "-created_date", limit }),
  );
  return orders;
};

export const recordNotification = async (base44, entry) => {
  const row = await base44.entities.PaymentNotifications.create({
    provider: PROVIDER,
    received_at: nowIso(),
    attempts: 1,
    ...entry,
  }).catch(() => null);
  return row;
};

export const markNotification = async (base44, id, patch) => {
  if (!id) return null;
  return base44.entities.PaymentNotifications.update(id, {
    processed_at: nowIso(),
    ...patch,
  }).catch(() => null);
};

export const reconcileOrderByExternalId = async (base44, externalOrderId) => {
  const order = firstRecord(
    await base44.entities.PaymentOrders.filter(
      { external_order_id: String(externalOrderId) },
      { limit: 1 },
    ),
  );
  if (!order) return null;
  return refreshPaymentOrder(base44, order.reference);
};

export const transactionStatusFromPayment = mapPaymentStatus;
export { publicOrder };