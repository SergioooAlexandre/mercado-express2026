import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowUpRight,
  Boxes,
  Package,
  ReceiptText,
  ScanBarcode,
  ShoppingBag,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { base44Admin as base44 } from "@/lib/admin-db";
import { listAllProducts, listOrders, pageItems } from "@/lib/admin-api";
import { statusLabel, statusTone } from "@/lib/order-status";
import { brl, formatDate } from "@/lib/format";

export const Route = createFileRoute("/_admin/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard — MERCADO EXPRESS" }] }),
  component: DashboardPage,
});

const MOVEMENT_LABEL = {
  entrada: "Entrada",
  saida: "Saída",
  ajuste: "Ajuste",
  venda: "Venda PDV",
  cancelamento: "Cancelamento",
  devolucao: "Devolução",
  perda: "Perda",
};

function DashboardPage() {
  const [data, setData] = useState({ orders: [], products: [], sales: [], saleItems: [], movements: [] });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      listOrders(300),
      listAllProducts(),
      base44.entities.PosSale.list({ limit: 300, sort: "-created_date" }),
      base44.entities.PosSaleItem.list({ limit: 400, sort: "-created_date" }),
      base44.entities.StockMovement.list({ limit: 8, sort: "-created_date" }),
    ])
      .then(([orders, products, sales, saleItems, movements]) =>
        setData({
          orders,
          products,
          sales: pageItems(sales),
          saleItems: pageItems(saleItems),
          movements: pageItems(movements),
        }),
      )
      .finally(() => setLoading(false));
  }, []);

  const stats = useMemo(() => {
    const { orders, products, sales, saleItems } = data;
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startOfWeek = startOfDay - 6 * 86400000;
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

    const validOrders = orders.filter((order) => order.status !== "cancelado");
    const validSales = sales.filter((sale) => sale.status === "concluida");
    const sum = (list) => list.reduce((total, item) => total + (item.total_cents || 0), 0);
    const since = (list, from) => list.filter((item) => new Date(item.created_date).getTime() >= from);

    const onlineToday = sum(since(validOrders, startOfDay));
    const pdvToday = sum(since(validSales, startOfDay));
    const onlineMonth = sum(since(validOrders, startOfMonth));
    const pdvMonth = sum(since(validSales, startOfMonth));
    const revenue = sum(validOrders) + sum(validSales);
    const count = validOrders.length + validSales.length;

    const days = [];
    for (let index = 6; index >= 0; index -= 1) {
      const stamp = startOfDay - index * 86400000;
      days.push({
        stamp,
        label: new Date(stamp).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }),
        online: 0,
        pdv: 0,
      });
    }
    for (const order of validOrders) {
      const time = new Date(order.created_date).getTime();
      const bucket = days.find((day) => time >= day.stamp && time < day.stamp + 86400000);
      if (bucket) bucket.online += (order.total_cents || 0) / 100;
    }
    for (const sale of validSales) {
      const time = new Date(sale.created_date).getTime();
      const bucket = days.find((day) => time >= day.stamp && time < day.stamp + 86400000);
      if (bucket) bucket.pdv += (sale.total_cents || 0) / 100;
    }

    const saleIds = new Set(validSales.map((sale) => sale.id));
    const productMap = new Map();
    for (const item of saleItems) {
      if (!saleIds.has(item.sale_id)) continue;
      const entry = productMap.get(item.product_name) || { name: item.product_name, qty: 0, total: 0 };
      entry.qty += Number(item.quantity) || 0;
      entry.total += item.total_cents || 0;
      productMap.set(item.product_name, entry);
    }

    return {
      revenue,
      today: onlineToday + pdvToday,
      week: sum(since(validOrders, startOfWeek)) + sum(since(validSales, startOfWeek)),
      month: onlineMonth + pdvMonth,
      pdvToday,
      pdvMonth,
      pdvCount: validSales.length,
      ticket: count ? Math.round(revenue / count) : 0,
      orders: orders.length,
      pending: orders.filter((order) => ["aguardando_pagamento", "pedido_recebido"].includes(order.status)).length,
      preparing: orders.filter((order) => order.status === "em_preparacao").length,
      done: orders.filter((order) => order.status === "entregue").length,
      canceled: orders.filter((order) => order.status === "cancelado").length,
      products: products.length,
      inactive: products.filter((product) => product.active === false).length,
      outOfStock: products.filter((product) => Number(product.stock) <= 0).length,
      lowStock: products.filter(
        (product) => Number(product.stock) > 0 && Number(product.stock) <= (product.low_stock_alert || 10),
      ).length,
      chart: days,
      top: [...productMap.values()].sort((a, b) => b.total - a.total).slice(0, 6),
    };
  }, [data]);

  const cards = [
    { label: "Faturamento hoje", value: brl(stats.today), icon: TrendingUp, tone: "bg-[#0F4C36] text-white" },
    { label: "Últimos 7 dias", value: brl(stats.week), icon: TrendingUp },
    { label: "Faturamento no mês", value: brl(stats.month), icon: Wallet },
    { label: "Faturamento total", value: brl(stats.revenue), icon: Wallet },
    { label: "Vendas no PDV hoje", value: brl(stats.pdvToday), icon: ScanBarcode },
    { label: "Ticket médio", value: brl(stats.ticket), icon: ReceiptText },
    { label: "Pedidos recebidos", value: stats.orders, icon: ShoppingBag },
    { label: "Aguardando confirmação", value: stats.pending, icon: ShoppingBag },
    { label: "Em preparação", value: stats.preparing, icon: Package },
    { label: "Concluídos", value: stats.done, icon: Package },
    { label: "Produtos cadastrados", value: stats.products, icon: Package },
    { label: "Produtos indisponíveis", value: stats.inactive, icon: Package },
    { label: "Estoque baixo", value: stats.lowStock, icon: AlertTriangle },
    { label: "Esgotados", value: stats.outOfStock, icon: AlertTriangle },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-semibold tracking-tight">Dashboard</h1>
          <p className="text-sm text-muted-foreground">Visão geral das vendas online e presenciais.</p>
        </div>
        <div className="flex gap-2">
          <Link
            to="/pdv"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#0F4C36] px-4 py-2 text-xs font-semibold text-white"
          >
            <ScanBarcode className="h-3.5 w-3.5" /> Abrir PDV
          </Link>
          <Link
            to="/pedidos"
            className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white px-4 py-2 text-xs font-semibold"
          >
            Pedidos <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {cards.map((card) => (
          <div key={card.label} className={`rounded-2xl border border-black/5 p-4 ${card.tone || "bg-white"}`}>
            <div className="flex items-center justify-between">
              <span
                className={`text-[11px] uppercase tracking-widest ${
                  card.tone ? "text-white/70" : "text-muted-foreground"
                }`}
              >
                {card.label}
              </span>
              <card.icon className={`h-4 w-4 ${card.tone ? "text-white/70" : "text-[#0F4C36]"}`} />
            </div>
            <p className="mt-2 font-heading text-xl font-semibold">{loading ? "—" : card.value}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <div className="rounded-2xl border border-black/5 bg-white p-4">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-base font-semibold">Vendas dos últimos 7 dias</h2>
            <div className="flex gap-3 text-[11px] text-muted-foreground">
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-[#0F4C36]" /> Online
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-[#E65A28]" /> PDV
              </span>
            </div>
          </div>
          <div className="mt-4 h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.chart}>
                <CartesianGrid strokeDasharray="3 3" stroke="#eceae4" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} width={44} />
                <Tooltip
                  formatter={(value) => brl(Math.round(Number(value) * 100))}
                  contentStyle={{ borderRadius: 12, fontSize: 12, border: "1px solid #e5e7eb" }}
                />
                <Bar dataKey="online" name="Online" fill="#0F4C36" radius={[6, 6, 0, 0]} />
                <Bar dataKey="pdv" name="PDV" fill="#E65A28" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-black/5 bg-white p-4">
          <h2 className="font-heading text-base font-semibold">Mais vendidos no PDV</h2>
          {loading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Carregando...</p>
          ) : stats.top.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Nenhuma venda presencial registrada ainda.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {stats.top.map((product, index) => (
                <li key={product.name} className="flex items-center gap-2 text-sm">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-cream text-[11px] font-semibold text-[#0F4C36]">
                    {index + 1}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{product.name}</span>
                  <span className="text-xs text-muted-foreground">{product.qty} un</span>
                  <span className="text-xs font-semibold">{brl(product.total)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-black/5 bg-white">
          <div className="flex items-center justify-between border-b border-black/5 px-4 py-3">
            <h2 className="font-heading text-base font-semibold">Últimos pedidos</h2>
            <Link to="/pedidos" className="text-xs font-medium text-[#0F4C36] hover:underline">
              Ver todos
            </Link>
          </div>
          {loading ? (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">Carregando pedidos...</p>
          ) : data.orders.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">Nenhum pedido recebido ainda.</p>
          ) : (
            <ul className="divide-y divide-black/5">
              {data.orders.slice(0, 6).map((order) => (
                <li key={order.id} className="flex flex-wrap items-center gap-2 px-4 py-3 text-sm">
                  <Link
                    to="/pedidos/$orderId"
                    params={{ orderId: order.id }}
                    className="font-medium text-[#0F4C36] hover:underline"
                  >
                    #{order.order_number}
                  </Link>
                  <span className="min-w-0 flex-1 truncate">{order.customer_name}</span>
                  <span className="text-xs text-muted-foreground">{formatDate(order.created_date)}</span>
                  <span className="font-semibold">{brl(order.total_cents)}</span>
                  <span className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${statusTone(order.status)}`}>
                    {statusLabel(order.status)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-2xl border border-black/5 bg-white">
          <div className="flex items-center justify-between border-b border-black/5 px-4 py-3">
            <h2 className="font-heading text-base font-semibold">Últimas movimentações de estoque</h2>
            <Link to="/estoque" className="text-xs font-medium text-[#0F4C36] hover:underline">
              Ver estoque
            </Link>
          </div>
          {loading ? (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">Carregando...</p>
          ) : data.movements.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">
              Nenhuma movimentação registrada ainda.
            </p>
          ) : (
            <ul className="divide-y divide-black/5">
              {data.movements.map((movement) => (
                <li key={movement.id} className="flex flex-wrap items-center gap-2 px-4 py-2.5 text-sm">
                  <span className="rounded-full bg-cream px-2 py-0.5 text-[11px] font-medium text-[#0F4C36]">
                    {MOVEMENT_LABEL[movement.type] || movement.type}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{movement.product_name}</span>
                  <span className="text-xs text-muted-foreground">
                    {movement.previous_stock} → {movement.new_stock}
                  </span>
                  <span className="text-[11px] text-muted-foreground">{formatDate(movement.created_date)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <Link
          to="/estoque"
          className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white px-4 py-2 text-xs font-semibold"
        >
          <Boxes className="h-3.5 w-3.5" /> Gerenciar estoque
        </Link>
        <Link
          to="/vendas"
          className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white px-4 py-2 text-xs font-semibold"
        >
          <ReceiptText className="h-3.5 w-3.5" /> Vendas do PDV
        </Link>
      </div>
    </div>
  );
}