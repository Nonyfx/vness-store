import { NextResponse } from "next/server";
import { price } from "../../../lib/pricing";
import { getData } from "../../../lib/store";
export const dynamic = "force-dynamic";

export async function POST(req) {
  const b = await req.json();
  const { lines, delivery, total, discount } = price(b.items, b.code, await getData());
  if (!lines.length) return NextResponse.json({ error: "Your cart is empty." }, { status: 400 });
  if (!b.name || !b.email || !b.phone || !b.address)
    return NextResponse.json({ error: "Fill in your name, email, phone and address." }, { status: 400 });

  const mode = b.mode === "pod" ? "pod" : "online";
  const charge = mode === "pod" ? delivery : total;
  if (charge <= 0) return NextResponse.json({ free: true });

  const key = process.env.PAYSTACK_SECRET_KEY;
  if (!key) return NextResponse.json({ error: "Payments are not set up yet." }, { status: 500 });
  const base = process.env.NEXT_PUBLIC_SITE_URL || new URL(req.url).origin;

  const res = await fetch("https://api.paystack.co/transaction/initialize", {
    method: "POST",
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
    body: JSON.stringify({
      email: b.email,
      amount: charge * 100,
      currency: "NGN",
      callback_url: base + "/success",
      metadata: {
        customer: b.name,
        phone: b.phone,
        address: b.address,
        mode: mode === "pod" ? "Pay on delivery (delivery fee paid now)" : "Paid in full online",
        balance_due_on_delivery: mode === "pod" ? total - delivery : 0,
        discount_code: b.code || "",
        discount,
        items: lines.map((l) => l.qty + " x " + l.name).join(", "),
      },
    }),
  });
  const d = await res.json();
  if (!d.status) return NextResponse.json({ error: "Payment could not start. Try again." }, { status: 502 });
  return NextResponse.json({ url: d.data.authorization_url });
}
