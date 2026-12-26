import { NextResponse } from "next/server";
import { isAdmin } from "../../../../lib/auth";
import { normalizeMedia } from "../../../../lib/media";
import { getData, PRODUCT_CATALOG_VERSION, saveData, storeStorageAvailable } from "../../../../lib/store";
export const dynamic = "force-dynamic";

const DEFAULT_CATS = ["Necklaces", "Rings", "Watches", "Clothing"];
const num = (v) => Math.max(0, Math.round(Number(v) || 0));

export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ error: "Login required" }, { status: 401 });
  return NextResponse.json({ ...(await getData()), storageAvailable: await storeStorageAvailable() });
}

export async function POST(req) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Login required" }, { status: 401 });
  try {
    const b = await req.json();
    const s = b.site || {};
    const categories = Array.isArray(s.categories)
      ? [...new Set(s.categories.map((category) => String(category).trim().slice(0, 40)).filter(Boolean))].slice(0, 30)
      : DEFAULT_CATS;
    if (!categories.length) categories.push(...DEFAULT_CATS);
    const products = (b.products || []).map((p, i) => {
      const media = normalizeMedia(p);
      return {
        id: String(p.id || "p" + Date.now() + i),
        name: String(p.name || "Untitled").slice(0, 120),
        description: String(p.description || "").replace(/\r\n/g, "\n").trim().slice(0, 2000),
        category: (Array.isArray(p.categories) ? p.categories : []).map((value) => String(value).trim()).find((value) => categories.includes(value)) || (categories.includes(p.category) ? p.category : categories[0]),
        categories: [...new Set((Array.isArray(p.categories) && p.categories.length ? p.categories : [p.category]).map((value) => String(value).trim()).filter((value) => categories.includes(value)))],
        price: num(p.price),
        variants: Array.isArray(p.variants) ? p.variants.slice(0, 10).map((group) => ({ name: String(group.name || "Option").slice(0, 40), options: (Array.isArray(group.options) ? group.options : []).slice(0, 30).map((option) => ({ label: String(option.label || "").slice(0, 60), price: num(option.price) })).filter((option) => option.label) })).filter((group) => group.options.length) : [],
        addons: Array.isArray(p.addons) ? p.addons.slice(0, 30).map((addon, index) => ({ id: String(addon.id || "addon-" + index).slice(0, 60), name: String(addon.name || "").slice(0, 80), price: num(addon.price) })).filter((addon) => addon.name) : [],
        bundleItems: Array.isArray(p.bundleItems) ? p.bundleItems.slice(0, 30).map((item, index) => ({ id: String(item.id || "bundle-" + index).slice(0, 60), name: String(item.name || "").slice(0, 80), price: num(item.price) })).filter((item) => item.name) : [],
        commitmentFee: p.commitmentFee === "" || p.commitmentFee == null ? null : num(p.commitmentFee),
        paymentOnDelivery: p.paymentOnDelivery !== false,
        freeShipping: !!p.freeShipping,
        soldOut: !!p.soldOut,
        media,
        images: media.filter((item) => item.type === "image").map((item) => item.url),
        videos: media.filter((item) => item.type === "video").map((item) => item.url),
      };
    });
    const codes = {};
    for (const [k, v] of Object.entries(s.codes || {})) {
      if (!k) continue;
      codes[k.trim().toUpperCase()] = {
        type: v.type === "fixed" ? "fixed" : "percent",
        value: num(v.value),
        expires: /^\d{4}-\d{2}-\d{2}$/.test(v.expires || "") ? v.expires : "",
      };
    }
    const a = s.about || {};
    const cleanText = (value, max) => String(value || "").replace(/\r\n/g, "\n").trim().slice(0, max);
    const about = {
      enabled: a.enabled !== false,
      heading: cleanText(a.heading, 120) || "About VNESS",
      story: cleanText(a.story, 4000),
      delivery: cleanText(a.delivery, 4000),
      returns: cleanText(a.returns, 4000),
    };
    const site = {
      about,
      notices: (s.notices || []).map((n) => String(n).trim()).filter(Boolean).slice(0, 10),
      whatsapp: String(s.whatsapp || "").replace(/\D/g, ""),
      deliveryFee: num(s.deliveryFee),
      freeDeliveryEnabled: s.freeDeliveryEnabled !== false,
      freeDeliveryFrom: num(s.freeDeliveryFrom),
      commitmentFee: num(s.commitmentFee ?? 5000),
      categories,
      codes,
    };
    await saveData({ products, site, catalogVersion: PRODUCT_CATALOG_VERSION });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: e.message || "Could not save" }, { status: 500 });
  }
}
