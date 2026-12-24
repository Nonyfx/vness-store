import crypto from "crypto";
import { NextResponse } from "next/server";
import { getOrder, getOrderByReference, getPaystackSecret, orderEmailsConfigured, sendOrderEmails, updateOrder } from "../../../../lib/orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function readMetadata(value) {
  if (value && typeof value === "object") return value;
  if (typeof value === "string") { try { return JSON.parse(value); } catch { return {}; } }
  return {};
}

export async function POST(req) {
  const secret = getPaystackSecret();
  if (!secret) return NextResponse.json({ error: "Webhook is not configured" }, { status: 503 });
  const raw = await req.text();
  const supplied = req.headers.get("x-paystack-signature") || "";
  const expected = crypto.createHmac("sha512", secret).update(raw).digest("hex");
  const a = Buffer.from(supplied, "hex");
  const b = Buffer.from(expected, "hex");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let event;
  try { event = JSON.parse(raw); } catch { return NextResponse.json({ error: "Invalid payload" }, { status: 400 }); }

  if (event.event === "bank.transfer.rejected") {
    const reference = event.data?.reference;
    const metadata = readMetadata(event.data?.metadata);
    const order = metadata.order_id ? await getOrder(metadata.order_id) : reference ? await getOrderByReference(reference) : null;
    if (order && order.reference === reference && order.status !== "paid") {
      await updateOrder(order.id, {
        status: "payment_failed",
        paymentError: event.data?.gateway_response || "The transfer amount did not match the order total.",
      });
    }
    return NextResponse.json({ received: true });
  }

  if (event.event !== "charge.success") return NextResponse.json({ received: true });

  const reference = event.data?.reference;
  const orderId = readMetadata(event.data?.metadata).order_id;
  if (!reference || !orderId) return NextResponse.json({ error: "Missing payment reference" }, { status: 400 });
  const order = await getOrder(orderId);
  if (!order || order.reference !== reference) return NextResponse.json({ error: "Order not found" }, { status: 404 });
  if (event.data.status !== "success" || event.data.currency !== "NGN" || Number(event.data.amount) !== order.amountDue * 100) {
    return NextResponse.json({ error: "Payment details do not match order" }, { status: 400 });
  }
  const updated = order.status === "paid" && order.fulfillmentStatus !== "pending" ? order : await updateOrder(orderId, {
    status: "paid",
    fulfillmentStatus: order.fulfillmentStatus === "pending" ? "confirmed" : order.fulfillmentStatus,
    amountPaid: order.amountDue,
    paidAt: new Date().toISOString(),
    paystackTransactionId: String(event.data.id || ""),
  });
  if (updated && !updated.emailSentAt && orderEmailsConfigured()) {
    try {
      if (!(await sendOrderEmails(updated))) return NextResponse.json({ error: "Order email delivery failed" }, { status: 502 });
      await updateOrder(orderId, { emailSentAt: new Date().toISOString() });
    } catch (error) {
      console.error("[v0] Order notification failed", error);
      return NextResponse.json({ error: "Order email delivery failed" }, { status: 502 });
    }
  }
  return NextResponse.json({ received: true });
}
