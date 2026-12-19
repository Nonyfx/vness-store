import { Redis } from "@upstash/redis";

const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const redis = url && token ? new Redis({ url, token, cache: "no-store" }) : null;
const ORDER_PREFIX = "vness:order:";

export function getPaystackSecret() {
  return process.env.PAYSTACK_SECRET_KEY || process.env.STRIPE_ACCESS_TOKEN || "";
}

export function ordersAvailable() {
  return !!redis;
}

export function orderEmailsConfigured() {
  return !!(process.env.RESEND_API_KEY || process.env.API_KEY);
}

export async function getOrder(id) {
  if (!redis || !id) return null;
  return redis.get(ORDER_PREFIX + id);
}

export async function saveOrder(order) {
  if (!redis) throw new Error("Order storage is unavailable. Connect the existing Upstash store before accepting orders.");
  await redis.set(ORDER_PREFIX + order.id, order);
  await redis.zadd("vness:orders", { score: Date.parse(order.createdAt), member: order.id });
  return order;
}

export async function listOrders() {
  if (!redis) throw new Error("Order storage is unavailable.");
  const ids = await redis.zrange("vness:orders", 0, 499, { rev: true });
  if (!ids.length) return [];
  const values = await Promise.all(ids.map((id) => getOrder(id)));
  return values.filter(Boolean);
}

export async function listOrdersForCustomer({ userId, email }) {
  const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
  const normalizedUserId = typeof userId === "string" ? userId : "";
  if (!normalizedUserId || !normalizedEmail) return [];

  const orders = await listOrders();
  return orders.filter((order) => {
    const ownerId = order.customer?.userId;
    if (ownerId) return ownerId === normalizedUserId;
    return order.customer?.email?.trim().toLowerCase() === normalizedEmail;
  });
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
  const updated = order.status === "paid" ? order : await updateOrder(orderId, { status: "paid", amountPaid: order.amountDue, paidAt: new Date().toISOString(), paystackTransactionId: String(payment.id || "") });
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
  const rows = order.items.map((item) => `${item.qty} × ${item.name} — ₦${Number(item.price * item.qty).toLocaleString("en-NG")}`).join("\n");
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
