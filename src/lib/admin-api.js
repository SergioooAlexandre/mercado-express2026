import { base44Admin as base44 } from "@/lib/admin-db";

export const pageItems = (result) => (Array.isArray(result) ? result : result?.items || []);

export async function listAllProducts() {
  let items = [];
  let cursor;
  for (let page = 0; page < 8; page += 1) {
    const result = await base44.entities.Product.list({ limit: 100, cursor, sort: "name" });
    items = items.concat(pageItems(result));
    if (Array.isArray(result) || !result.has_more) break;
    cursor = result.next_cursor;
  }
  return items;
}

export const listOrders = async (limit = 200) =>
  pageItems(await base44.entities.Order.list({ limit, sort: "-created_date" }));

export const listOrderItems = async (orderId) =>
  pageItems(await base44.entities.OrderItem.filter({ order_id: orderId }));

export const listOrderHistory = async (orderId) =>
  pageItems(
    await base44.entities.OrderStatusHistory.filter({ order_id: orderId }, { sort: "created_date" }),
  );

export const getSettingsRecord = async () => {
  const items = pageItems(await base44.entities.StoreSettings.list({ limit: 1 }));
  return items[0] || null;
};

export const centsToInput = (cents) => (Number(cents || 0) / 100).toFixed(2).replace(".", ",");

export const inputToCents = (value) => {
  const normalized = String(value || "")
    .replace(/\./g, "")
    .replace(",", ".")
    .replace(/[^\d.]/g, "");
  return Math.round(Number(normalized || 0) * 100);
};