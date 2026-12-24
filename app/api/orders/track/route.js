import { NextResponse } from "next/server";
import { getOrder } from "../../../../lib/orders";

export const dynamic = "force-dynamic";

export async function GET(req) {
  const params = new URL(req.url).searchParams;
  const id = (params.get("order") || "").trim();
  const email = (params.get("email") || "").trim().toLowerCase();
  const phone = (params.get("phone") || "").replace(/\D/g, "");
  if (!id || (!email && !phone)) return NextResponse.json({ error: "Enter your order reference and the email or phone number used at checkout." }, { status: 400 });
  const order = await getOrder(id);
  const orderEmail = String(order?.customer?.email || "").trim().toLowerCase();
  const orderPhone = String(order?.customer?.phone || "").replace(/\D/g, "");
  const emailMatches = !!email && email === orderEmail;
  const phoneMatches = !!phone && phone === orderPhone;
  if (!order || (!emailMatches && !phoneMatches)) return NextResponse.json({ error: "We couldn't find an order matching those details." }, { status: 404 });
  return NextResponse.json({ order: {
    id: order.id, createdAt: order.createdAt, status: order.status,
    fulfillmentStatus: order.fulfillmentStatus || "pending",
    estimatedDelivery: order.estimatedDelivery || null,
    items: (order.items || []).map(item => ({ name: item.name, qty: item.qty, price: item.price, options: item.options || {}, bundleItems: item.bundleItems || [], addons: item.addons || [] })),
    total: order.total, amountPaid: order.amountPaid || 0, balanceDue: order.balanceDue || 0,
  } });
}
