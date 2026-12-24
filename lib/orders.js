import crypto from "crypto";
import { and, desc, eq, isNull, or, sql } from "drizzle-orm";
import { databaseConfigured, db } from "./db";
import { storeOrders } from "./db/schema";

export function getPaystackSecret() {
  return process.env.PAYSTACK_SECRET_KEY || "";
}

export function ordersAvailable() {
  return databaseConfigured;
}

export function orderEmailsConfigured() {
  return !!(process.env.RESEND_API_KEY || process.env.API_KEY);
}

export async function getOrder(id) {
  if (!db || !id) return null;
  const [row] = await db.select({ orderData: storeOrders.orderData }).from(storeOrders).where(eq(storeOrders.id, id)).limit(1);
  return row?.orderData || null;
}

export async function getOrderByReference(reference) {
  if (!db || !reference) return null;
  const [row] = await db.select({ orderData: storeOrders.orderData }).from(storeOrders).where(sql`${storeOrders.orderData}->>'reference' = ${reference}`).limit(1);
  return row?.orderData || null;
}

export async function saveOrder(order) {
  if (!db) throw new Error("Order storage is unavailable: the Neon database is not configured in this environment.");
  const values = {
    id: order.id,
    createdAt: new Date(order.createdAt),
    customerUserId: order.customer?.userId || null,
    customerEmail: order.customer?.email?.trim().toLowerCase() || "unknown",
    status: order.status || "pending",
    fulfillmentStatus: order.fulfillmentStatus || "confirmed",
    orderData: order,
    updatedAt: new Date(),
  };
  await db.insert(storeOrders).values(values).onConflictDoUpdate({
    target: storeOrders.id,
    set: {
      createdAt: values.createdAt,
      customerUserId: values.customerUserId,
      customerEmail: values.customerEmail,
      status: values.status,
      fulfillmentStatus: values.fulfillmentStatus,
      orderData: values.orderData,
      updatedAt: values.updatedAt,
    },
  });
  return order;
}

export async function listOrders() {
  if (!db) throw new Error("Order storage is unavailable: the Neon database is not configured in this environment.");
  const rows = await db.select({ orderData: storeOrders.orderData }).from(storeOrders).orderBy(desc(storeOrders.createdAt)).limit(500);
  return rows.map((row) => row.orderData);
}

export async function listOrdersForCustomer({ userId, email }) {
  const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
  const normalizedUserId = typeof userId === "string" ? userId : "";
  if (!normalizedUserId || !normalizedEmail) return [];

  if (!db) throw new Error("Order storage is unavailable: the Neon database is not configured in this environment.");
  const rows = await db.select({ orderData: storeOrders.orderData }).from(storeOrders).where(
    or(
      eq(storeOrders.customerUserId, normalizedUserId),
      and(isNull(storeOrders.customerUserId), sql`lower(${storeOrders.customerEmail}) = ${normalizedEmail}`),
    ),
  ).orderBy(desc(storeOrders.createdAt)).limit(100);
  return rows.map((row) => row.orderData);
}

export async function updateOrder(id, change) {
  const current = await getOrder(id);
  if (!current) return null;
  const next = { ...current, ...change, updatedAt: new Date().toISOString() };
  return saveOrder(next);
}

export async function verifyOrderPayment(orderId, reference) {
  const key = getPaystackSecret();
  if (!key || typeof orderId !== "string" || typeof reference !== "string") return "pending";
  const order = await getOrder(orderId);
  if (!order || order.reference !== reference) return "pending";
  const response = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
    headers: { Authorization: `Bearer ${key}` },
    cache: "no-store",
  });
  const result = await response.json();
  const payment = result.data;
  if (!response.ok || !result.status || payment?.status !== "success" || payment.currency !== "NGN" || Number(payment.amount) !== order.amountDue * 100 || payment.reference !== order.reference) return order.status === "paid" ? "paid" : "pending";
  const updated = order.status === "paid" ? order : await updateOrder(orderId, { status: "paid", fulfillmentStatus: "confirmed", amountPaid: order.amountDue, paidAt: new Date().toISOString(), paystackTransactionId: String(payment.id || "") });
  if (updated && !updated.emailSentAt && orderEmailsConfigured()) {
    try { if (await sendOrderEmails(updated)) await updateOrder(orderId, { emailSentAt: new Date().toISOString() }); }
    catch (error) { console.error("[v0] Order notification failed", error); }
  }
  return "paid";
}

export async function sendOrderEmails(order) {
  const key = process.env.RESEND_API_KEY || process.env.API_KEY;
  const owner = process.env.ORDER_EMAIL || "sagasorcery@gmail.com";
  if (!key) return false;
  const rows = order.items.map((item) => `${item.qty} × ${item.name} — ₦${Number(item.price * item.qty).toLocaleString("en-NG")}${Object.entries(item.options || {}).map(([key,value]) => `\\n  ${key}: ${value}`).join("")}${(item.addons || []).map(addon => `\\n  + ${addon.name} — ₦${Number(addon.price).toLocaleString("en-NG")}`).join("")}`).join("\n");
  const status = order.status === "paid" ? "Payment confirmed" : "Order received";
  const ownerText = `${status}\nOrder ${order.id}\n\n${rows}\n\nTotal: ₦${Number(order.total).toLocaleString("en-NG")}\nPaid now: ₦${Number(order.amountPaid || 0).toLocaleString("en-NG")}\nBalance on delivery: ₦${Number(order.balanceDue || 0).toLocaleString("en-NG")}\n\nCustomer: ${order.customer.name}\nEmail: ${order.customer.email}\nPhone: ${order.customer.phone}\nAddress: ${order.customer.address}`;
  const customerText = `Thank you for ordering from VNESS. Your order ${order.id} has been received. ${order.status === "paid" ? "Your payment is confirmed." : "We will confirm your pay-on-delivery order shortly."}\n\n${rows}\n\nOrder total: ₦${Number(order.total).toLocaleString("en-NG")}\nPaid now: ₦${Number(order.amountPaid || 0).toLocaleString("en-NG")}\nBalance due on delivery: ₦${Number(order.balanceDue || 0).toLocaleString("en-NG")}\n\nWe will contact you to confirm delivery.`;
  const send = (to, subject, text) => fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.ORDER_EMAIL_FROM || "VNESS Store <orders@resend.dev>", to: [to], subject, text }),
  });
  const [ownerResponse, customerResponse] = await Promise.all([
    send(owner, `${status}: ${order.id}`, ownerText),
    send(order.customer.email, `VNESS order ${order.id} received`, customerText),
  ]);
  return ownerResponse.ok && customerResponse.ok;
}
