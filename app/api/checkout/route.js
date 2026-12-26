import crypto from "crypto";
import { NextResponse } from "next/server";
import { price } from "../../../lib/pricing";
import { getData } from "../../../lib/store";
import { getSession } from "../../../lib/auth";
import { getPaystackSecret, ordersAvailable, saveOrder, sendOrderEmails, updateOrder } from "../../../lib/orders";
import { publicOrigin } from "../../../lib/site-url";
export const dynamic = "force-dynamic";

const clean = (value, limit) => typeof value === "string" ? value.trim().slice(0, limit) : "";

export async function POST(req) {
  let b;
  try { b = await req.json(); } catch { return NextResponse.json({ error: "Invalid checkout details." }, { status: 400 }); }
  const name = clean(b.name, 120);
  const submittedEmail = clean(b.email, 254).toLowerCase();
  const phone = clean(b.phone, 40);
  const address = clean(b.address, 500);
  const session = await getSession();
  const verifiedUser = session?.user?.emailVerified ? session.user : null;
  const email = verifiedUser?.email?.trim().toLowerCase() || submittedEmail;
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !phone || !address)
    return NextResponse.json({ error: "Enter your name, a valid email, phone and delivery address." }, { status: 400 });
  if (!Array.isArray(b.items) || !b.items.length || b.items.length > 50 || b.items.some((item) => !Number.isInteger(item.qty) || item.qty < 1 || item.qty > 20 || typeof item.id !== "string"))
    return NextResponse.json({ error: "Your cart contains invalid quantities." }, { status: 400 });
  if (!ordersAvailable()) return NextResponse.json({ error: "Order storage is unavailable. Please contact the store owner." }, { status: 503 });

  const data = await getData();
  const { lines, subtotal, delivery, total, discount } = price(b.items, clean(b.code, 60), data);
  if (!lines.length) return NextResponse.json({ error: "Your cart is empty or products are unavailable." }, { status: 400 });
  if (lines.some((line) => line.unitPrice <= 0)) return NextResponse.json({ error: "Each product must have a positive amount. Select at least one included item before checkout." }, { status: 400 });
  if (b.mode === "pod" && lines.some((line) => line.paymentOnDelivery === false)) return NextResponse.json({ error: "Pay on delivery is not available for one or more products in your order." }, { status: 400 });
  const mode = b.mode === "pod" ? "pod" : "online";
  const configuredCommitment = Number(data.site.commitmentFee);
  const defaultCommitment = Number.isFinite(configuredCommitment) && configuredCommitment >= 0 ? Math.round(configuredCommitment) : 5000;
  const commitmentFee = mode === "pod"
    ? Math.min(total, Math.max(...lines.map((line) => Math.max(0, Math.round(line.commitmentFee == null ? defaultCommitment : Number(line.commitmentFee))))))
    : 0;
  const amountDue = mode === "pod" ? commitmentFee : total;
  const id = crypto.randomUUID();
  const reference = "vness_" + crypto.randomBytes(16).toString("hex");
  const order = {
    id, reference,
    createdAt: new Date().toISOString(),
    customer: { name, email, phone, address, ...(verifiedUser ? { userId: verifiedUser.id } : {}) },
    items: lines.map((line) => ({ id: line.id, name: line.name, price: line.unitPrice, qty: line.qty, options: line.options, bundleItems: line.bundleItems || [], addons: line.addons })),
    subtotal, discount, delivery, total,
    mode, amountDue, amountPaid: 0,
    balanceDue: Math.max(0, total - amountDue),
    status: amountDue > 0 ? "pending" : "confirmed",
    fulfillmentStatus: amountDue === 0 ? "confirmed" : "pending",
    paymentProvider: "paystack",
  };
  try { await saveOrder(order); }
  catch (error) { return NextResponse.json({ error: error.message }, { status: 503 }); }

  if (amountDue === 0) {
    try { if (await sendOrderEmails(order)) await updateOrder(id, { emailSentAt: new Date().toISOString() }); }
    catch (error) { console.error("[v0] Order notification failed", error); }
    return NextResponse.json({ free: true, orderId: id });
  }

  const key = getPaystackSecret();
  if (!key) {
    await updateOrder(id, { status: "payment_not_configured" });
    return NextResponse.json({ error: "Paystack is not configured. Please contact the store owner." }, { status: 503 });
  }
  const base = publicOrigin(req);
  const metadata = {
    order_id: id, customer: name, phone, address,
    mode: mode === "pod" ? "Pay on delivery commitment fee" : "Paid in full online",
    balance_due_on_delivery: order.balanceDue,
    discount_code: clean(b.code, 60), discount,
    items: lines.map((line) => `${line.qty} x ${line.name}`).join(", "),
  };

  if (b.paymentMethod === "transfer") {
    if (amountDue < 100) {
      await updateOrder(id, { status: "payment_initialization_failed" });
      return NextResponse.json({ error: "Bank transfer needs a payment of at least ₦100. Pay by card or USSD instead." }, { status: 400 });
    }
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    try {
      const response = await fetch("https://api.paystack.co/charge", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          email, amount: amountDue * 100, currency: "NGN", reference, metadata,
          bank_transfer: { account_expires_at: expiresAt },
        }),
      });
      const result = await response.json();
      const data = result.data;
      if (!response.ok || !result.status || data?.status !== "pending_bank_transfer" || !data?.account_number) {
        await updateOrder(id, { status: "payment_initialization_failed" });
        const reason = String(result.message || "").toLowerCase();
        const unavailable = /not enabled|not available|not supported|not activated|disabled|not allowed/.test(reason);
        return NextResponse.json({
          error: unavailable
            ? "Bank transfer is not enabled on the store's Paystack account yet. Enable Pay with Transfer in the Paystack dashboard, or pay by card or USSD."
            : "Bank transfer could not start. Try again or pay by card.",
        }, { status: 502 });
      }
      const transfer = {
        accountNumber: String(data.account_number),
        accountName: String(data.account_name || ""),
        bankName: String(data.bank?.name || ""),
        expiresAt: data.account_expires_at || expiresAt,
        reference,
      };
      await updateOrder(id, { transfer });
      return NextResponse.json({ transfer: { ...transfer, orderId: id, amount: amountDue } });
    } catch {
      await updateOrder(id, { status: "payment_initialization_failed" });
      return NextResponse.json({ error: "Unable to reach Paystack. Please try again." }, { status: 502 });
    }
  }

  try {
    const response = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        email, amount: amountDue * 100, currency: "NGN", reference,
        callback_url: `${base}/success?order=${encodeURIComponent(id)}`,
        metadata,
      }),
    });
    const result = await response.json();
    if (!response.ok || !result.status || !result.data?.authorization_url) {
      await updateOrder(id, { status: "payment_initialization_failed" });
      return NextResponse.json({ error: "Payment could not start. Try again." }, { status: 502 });
    }
    return NextResponse.json({ url: result.data.authorization_url });
  } catch {
    await updateOrder(id, { status: "payment_initialization_failed" });
    return NextResponse.json({ error: "Unable to reach Paystack. Please try again." }, { status: 502 });
  }
}
