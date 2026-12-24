import { NextResponse } from "next/server";
import { isAdmin } from "../../../../lib/auth";
import { listOrders, updateOrder } from "../../../../lib/orders";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ error: "Login required" }, { status: 401 });
  try { return NextResponse.json({ orders: await listOrders() }); }
  catch (error) { return NextResponse.json({ error: error.message }, { status: 503 }); }
}

export async function PATCH(req) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Login required" }, { status: 401 });
  try {
    const body = await req.json();
    const id = typeof body.id === "string" ? body.id.slice(0, 80) : "";
    const status = ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"].includes(body.status) ? body.status : null;
    if (!id || !status) return NextResponse.json({ error: "Invalid order update" }, { status: 400 });
    const estimatedDelivery = typeof body.estimatedDelivery === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.estimatedDelivery) ? body.estimatedDelivery : body.estimatedDelivery === "" ? null : undefined;
    const order = await updateOrder(id, { fulfillmentStatus: status, ...(estimatedDelivery !== undefined ? { estimatedDelivery } : {}) });
    return order ? NextResponse.json({ order }) : NextResponse.json({ error: "Order not found" }, { status: 404 });
  } catch (error) { return NextResponse.json({ error: error.message }, { status: 500 }); }
}
