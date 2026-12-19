import { NextResponse } from "next/server";
import { getOrder, verifyOrderPayment } from "../../../../lib/orders";

export const dynamic = "force-dynamic";

export async function GET(req) {
  const orderId = new URL(req.url).searchParams.get("order") || "";
  if (!orderId) return NextResponse.json({ error: "Missing order." }, { status: 400 });
  const order = await getOrder(orderId);
  if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });
  if (order.status === "paid") return NextResponse.json({ status: "paid" });
  if (order.status === "payment_failed") return NextResponse.json({ status: "failed", reason: order.paymentError || "" });
  if (!order.transfer) return NextResponse.json({ status: "pending" });

  let state = "pending";
  try { state = await verifyOrderPayment(order.id, order.reference); }
  catch (error) { console.error("[v0] Transfer status check failed", error); }
  if (state === "paid") return NextResponse.json({ status: "paid" });

  const expiresAt = order.transfer.expiresAt;
  if (expiresAt && Date.now() > new Date(expiresAt).getTime()) return NextResponse.json({ status: "expired", expiresAt });
  return NextResponse.json({ status: "pending", expiresAt });
}
