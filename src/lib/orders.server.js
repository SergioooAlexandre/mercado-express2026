const MIN_ORDER_DEFAULT = 4000;
const DELIVERY_FEE_DEFAULT = 790;
const FREE_DELIVERY_DEFAULT = 15000;

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export const asList = (result) => (Array.isArray(result) ? result : result?.items || []);

// Aceita tanto o cliente do visitante quanto o cliente de serviço.
export const adminClient = (base44) => (base44?.asServiceRole ? base44.asServiceRole : base44);

export function generateOrderNumber() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let code = "";
  for (const byte of bytes) code += alphabet[byte % alphabet.length];
  return `MX-${code}`;
}

export async function loadSettings(base44) {
  const list = asList(await adminClient(base44).entities.StoreSettings.list({ limit: 1 }));
  return list[0] || null;
}

const clean = (value, max = 200) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

export function validateCustomer(payload) {
  const name = clean(payload.customer_name, 120);
  const phone = clean(payload.customer_phone, 20).replace(/\D/g, "");
  if (name.length < 3) throw new HttpError(400, "Informe o nome completo do cliente.");
  if (phone.length < 10 || phone.length > 13) throw new HttpError(400, "Informe um telefone válido com DDD.");

  const deliveryType = payload.delivery_type === "retirada" ? "retirada" : "entrega";
  const address = {
    address_type: ["residencial", "comercial", "outro"].includes(payload.address_type)
      ? payload.address_type
      : "residencial",
    cep: clean(payload.cep, 12),
    street: clean(payload.street, 160),
    street_number: clean(payload.street_number, 20),
    complement: clean(payload.complement, 80),
    district: clean(payload.district, 80),
    city: clean(payload.city, 80),
    reference: clean(payload.reference, 160),
  };

  if (deliveryType === "entrega") {
    if (!address.cep || !address.street || !address.street_number || !address.district || !address.city) {
      throw new HttpError(400, "Preencha o endereço completo para entrega.");
    }
  }

  return {
    customer_name: name,
    customer_phone: phone,
    customer_email: clean(payload.customer_email, 160) || null,
    customer_cpf: clean(payload.customer_cpf, 20).replace(/\D/g, "") || null,
    delivery_type: deliveryType,
    delivery_window: clean(payload.delivery_window, 60),
    notes: clean(payload.notes, 400),
    needs_change: Boolean(payload.needs_change),
    change_for_cents: Math.max(0, Math.round(Number(payload.change_for_cents) || 0)),
    ...address,
  };
}

export async function buildOrderLines(base44, items) {
  if (!Array.isArray(items) || items.length === 0) throw new HttpError(400, "Seu carrinho está vazio.");
  if (items.length > 80) throw new HttpError(400, "Muitos itens no pedido.");

  const ids = items.map((item) => clean(item.product_id, 60)).filter(Boolean);
  const products = asList(
    await adminClient(base44).entities.Product.filter({ id: { $in: ids } }),
  );
  if (products.length === 0) throw new HttpError(400, "Produtos indisponíveis no catálogo.");

  const byId = new Map(products.map((product) => [product.id, product]));
  const lines = [];

  for (const item of items) {
    const product = byId.get(clean(item.product_id, 60));
    if (!product || product.active === false) {
      throw new HttpError(400, "Um dos produtos não está mais disponível.");
    }
    const quantity = Math.round(Number(item.quantity) * 1000) / 1000;
    if (!Number.isFinite(quantity) || quantity <= 0) throw new HttpError(400, "Quantidade inválida.");
    if (quantity < (product.min_qty || 1)) {
      throw new HttpError(400, `Quantidade mínima de ${product.name} não atingida.`);
    }
    if (quantity > (product.stock ?? 0)) {
      throw new HttpError(400, `Estoque insuficiente para ${product.name}.`);
    }
    const unitPrice = product.promo_price_cents ?? product.price_cents;
    lines.push({
      product,
      quantity,
      unit_price_cents: unitPrice,
      total_cents: Math.round(unitPrice * quantity),
    });
  }

  return lines;
}

export function computeTotals(lines, settings, deliveryType, district) {
  const subtotal = lines.reduce((sum, line) => sum + line.total_cents, 0);
  const minOrder = settings?.min_order_cents || MIN_ORDER_DEFAULT;
  if (subtotal < minOrder) {
    throw new HttpError(400, `O pedido mínimo é de R$ ${(minOrder / 100).toFixed(2).replace(".", ",")}.`);
  }

  let fee = 0;
  if (deliveryType === "entrega") {
    const freeAbove = settings?.free_delivery_above_cents ?? FREE_DELIVERY_DEFAULT;
    if (!(freeAbove > 0 && subtotal >= freeAbove)) {
      const hood = (settings?.neighborhoods || []).find((item) => item.name === district);
      fee = hood ? Number(hood.fee_cents) || 0 : settings?.delivery_fee_cents || DELIVERY_FEE_DEFAULT;
    }
  }

  return { subtotal, fee, total: subtotal + fee };
}

export async function recordHistory(base44, order, toStatus, note, fromStatus = "") {
  await adminClient(base44).entities.OrderStatusHistory.create({
    order_id: order.id,
    order_number: order.order_number,
    from_status: fromStatus,
    to_status: toStatus,
    note: note || "",
    changed_by: "sistema",
  });
}

export async function markOrderPaid(base44, order, note) {
  if (!order || order.payment_status === "pago") return order;
  const patch = { payment_status: "pago", paid_at: new Date().toISOString() };
  if (!order.status || order.status === "aguardando_pagamento") patch.status = "pagamento_confirmado";

  await adminClient(base44).entities.Order.update(order.id, patch);
  await recordHistory(
    base44,
    order,
    patch.status || order.status,
    note || "Pagamento Pix confirmado pela Stripe",
    order.status,
  );

  return { ...order, ...patch };
}

export async function findOrderByNumber(base44, orderNumber) {
  const list = asList(
    await adminClient(base44).entities.Order.filter({ order_number: clean(orderNumber, 30) }),
  );
  return list[0] || null;
}

export async function findOrderItems(base44, orderId) {
  return asList(await adminClient(base44).entities.OrderItem.filter({ order_id: orderId }));
}

// Devolve ao estoque os itens de um pedido cancelado. Idempotente: só existe uma
// movimentação de cancelamento por pedido, então nunca devolve duas vezes.
export async function releaseOrderStock(base44, order, note = "Pedido cancelado") {
  const db = adminClient(base44);
  const already = asList(
    await db.entities.StockMovement.filter(
      { reference: order.order_number, type: "cancelamento" },
      { limit: 1 },
    ),
  );
  if (already[0]) return false;

  const items = await findOrderItems(base44, order.id);
  if (!items.length) return false;

  for (const item of items) {
    const product = asList(
      await db.entities.Product.filter({ id: item.product_id }, { limit: 1 }),
    )[0];
    if (!product) continue;
    const quantity = Number(item.quantity) || 0;
    const previous = Number(product.stock) || 0;
    await db.entities.Product.updateMany({ id: product.id }, { $inc: { stock: quantity } });
    await db.entities.StockMovement.create({
      product_id: product.id,
      product_name: product.name,
      type: "cancelamento",
      origin: "online",
      quantity,
      previous_stock: previous,
      new_stock: Math.round((previous + quantity) * 1000) / 1000,
      reference: order.order_number,
      note,
      operator: "painel",
    });
  }
  return true;
}

export async function cancelOrder(base44, order, note, changedBy = "painel") {
  const db = adminClient(base44);
  const patch = { status: "cancelado" };
  if (order.payment_status === "pendente") patch.payment_status = "falhou";
  const updated = await db.entities.Order.update(order.id, patch);
  const released = await releaseOrderStock(base44, order, note);
  await db.entities.OrderStatusHistory.create({
    order_id: order.id,
    order_number: order.order_number,
    from_status: order.status,
    to_status: "cancelado",
    note: released ? `${note} · estoque devolvido` : note,
    changed_by: changedBy,
  });
  return { order: { ...updated, ...patch }, released };
}

// Pedido online não pago cujo Pix venceu: cancela e libera o estoque reservado.
export async function expireUnpaidOrder(base44, order) {
  if (!order || order.status !== "aguardando_pagamento") return order;
  if (order.payment_status === "pago") return order;
  const expires = Date.parse(String(order.pix_expires_at || ""));
  if (!Number.isFinite(expires) || expires > Date.now()) return order;
  const result = await cancelOrder(base44, order, "Pix expirado sem pagamento", "sistema");
  return result.order;
}

export async function createOrderRecord(
  base44,
  { customer, lines, subtotal, fee, total, paymentMethod, paymentProvider },
) {
  const method = ["pix", "cartao", "dinheiro"].includes(paymentMethod) ? paymentMethod : "dinheiro";
  const provider = ["stripe", "mercadopago"].includes(paymentProvider)
    ? paymentProvider
    : "na_entrega";
  // Online (Stripe ou Mercado Pago) aguarda confirmação real; na entrega é pago no recebimento.
  const online = provider !== "na_entrega";
  const orderNumber = generateOrderNumber();

  const order = await adminClient(base44).entities.Order.create({
    order_number: orderNumber,
    ...customer,
    payment_method: method,
    payment_provider: provider,
    payment_status: online ? "pendente" : "na_entrega",
    status: online ? "aguardando_pagamento" : "pedido_recebido",
    needs_change: Boolean(customer.needs_change),
    change_for_cents: Math.max(0, Math.round(Number(customer.change_for_cents) || 0)),
    subtotal_cents: subtotal,
    discount_cents: 0,
    delivery_fee_cents: fee,
    total_cents: total,
    items_count: lines.length,
    demo: false,
  });

  const items = await adminClient(base44).entities.OrderItem.bulkCreate(
    lines.map((line) => ({
      order_id: order.id,
      order_number: orderNumber,
      product_id: line.product.id,
      product_name: line.product.name,
      product_slug: line.product.slug,
      image_key: line.product.image_key || "",
      image_url: line.product.image_url || "",
      unit: line.product.unit,
      quantity: line.quantity,
      unit_price_cents: line.unit_price_cents,
      total_cents: line.total_cents,
    })),
  );

  await adminClient(base44).entities.Product.bulkUpdate(
    lines.map((line) => ({
      id: line.product.id,
      stock: Math.max(0, Math.round((line.product.stock - line.quantity) * 1000) / 1000),
    })),
  );

  await adminClient(base44).entities.StockMovement.bulkCreate(
    lines.map((line) => ({
      product_id: line.product.id,
      product_name: line.product.name,
      type: "venda",
      origin: "online",
      quantity: line.quantity,
      previous_stock: line.product.stock,
      new_stock: Math.max(0, Math.round((line.product.stock - line.quantity) * 1000) / 1000),
      reference: orderNumber,
      note: "Pedido feito pelo site",
      operator: "site",
    })),
  );

  await recordHistory(base44, order, order.status, "Pedido criado pelo site");

  return { ...order, items: Array.isArray(items) ? items : items?.items || [] };
}

export function publicOrder(order, items) {
  return {
    order_number: order.order_number,
    customer_name: order.customer_name,
    customer_phone: order.customer_phone,
    customer_email: order.customer_email,
    address_type: order.address_type,
    cep: order.cep,
    street: order.street,
    street_number: order.street_number,
    complement: order.complement,
    district: order.district,
    city: order.city,
    reference: order.reference,
    delivery_type: order.delivery_type,
    delivery_window: order.delivery_window,
    notes: order.notes,
    payment_method: order.payment_method,
    payment_provider: order.payment_provider || "na_entrega",
    payment_status: order.payment_status,
    needs_change: order.needs_change,
    change_for_cents: order.change_for_cents,
    subtotal_cents: order.subtotal_cents,
    discount_cents: order.discount_cents,
    delivery_fee_cents: order.delivery_fee_cents,
    total_cents: order.total_cents,
    status: order.status,
    created_date: order.created_date,
    pix_code: order.pix_code || null,
    pix_qr_image: order.pix_qr_image || null,
    pix_expires_at: order.pix_expires_at || null,
    items: (items || []).map((item) => ({
      product_name: item.product_name,
      product_slug: item.product_slug,
      image_key: item.image_key,
      image_url: item.image_url,
      unit: item.unit,
      quantity: item.quantity,
      unit_price_cents: item.unit_price_cents,
      total_cents: item.total_cents,
    })),
  };
}