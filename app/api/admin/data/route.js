import { NextResponse } from "next/server";
import { isAdmin } from "../../../../lib/auth";
import { getData, saveData } from "../../../../lib/store";
export const dynamic = "force-dynamic";

const CATS = ["Necklaces", "Rings", "Watches", "Clothing"];
const num = (v) => Math.max(0, Math.round(Number(v) || 0));

export async function GET() {
  if (!isAdmin()) return NextResponse.json({ error: "Login required" }, { status: 401 });
  return NextResponse.json(await getData());
}

export async function POST(req) {
  if (!isAdmin()) return NextResponse.json({ error: "Login required" }, { status: 401 });
  try {
    const b = await req.json();
    const products = (b.products || []).map((p, i) => ({
      id: String(p.id || "p" + Date.now() + i),
      name: String(p.name || "Untitled").slice(0, 120),
      category: CATS.includes(p.category) ? p.category : "Clothing",
      price: num(p.price),
      soldOut: !!p.soldOut,
      images: (p.images || []).map(String).filter((u) => u.startsWith("/") || u.startsWith("https://")),
    }));
    const s = b.site || {};
    const codes = {};
    for (const [k, v] of Object.entries(s.codes || {})) {
      if (!k) continue;
      codes[k.trim().toUpperCase()] = {
        type: v.type === "fixed" ? "fixed" : "percent",
        value: num(v.value),
        expires: /^\d{4}-\d{2}-\d{2}$/.test(v.expires || "") ? v.expires : "",
      };
    }
    const site = {
      notices: (s.notices || []).map((n) => String(n).trim()).filter(Boolean).slice(0, 10),
      whatsapp: String(s.whatsapp || "").replace(/\D/g, ""),
      deliveryFee: num(s.deliveryFee),
      freeDeliveryFrom: num(s.freeDeliveryFrom),
      codes,
    };
    await saveData({ products, site });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: e.message || "Could not save" }, { status: 500 });
  }
}
