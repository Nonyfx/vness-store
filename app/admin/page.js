"use client";
import { useEffect, useState } from "react";

const CATS = ["Necklaces", "Rings", "Watches", "Clothing"];

async function shrink(file) {
  const bmp = await createImageBitmap(file);
  const s = Math.min(1, 1400 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * s);
  c.height = Math.round(bmp.height * s);
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((r) => c.toBlob(r, "image/jpeg", 0.85));
}

export default function Admin() {
  const [state, setState] = useState("loading");
  const [pw, setPw] = useState("");
  const [d, setD] = useState(null);
  const [codes, setCodes] = useState([]);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const r = await fetch("/api/admin/data");
    if (r.status === 401) return setState("login");
    const j = await r.json();
    setD({ products: j.products, site: j.site });
    setCodes(Object.entries(j.site.codes || {}).map(([code, v]) => ({ code, ...v })));
    setState("ready");
  }
  useEffect(() => { load(); }, []);

  async function login() {
    const r = await fetch("/api/admin/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: pw }) });
    if (r.ok) { setMsg(""); load(); } else setMsg("Wrong password.");
  }

  const upP = (i, patch) => setD((x) => ({ ...x, products: x.products.map((p, k) => (k === i ? { ...p, ...patch } : p)) }));
  const upS = (patch) => setD((x) => ({ ...x, site: { ...x.site, ...patch } }));
  const upC = (i, patch) => setCodes((c) => c.map((x, k) => (k === i ? { ...x, ...patch } : x)));

  async function upload(i, files) {
    setMsg("Uploading photos...");
    for (const f of Array.from(files)) {
      try {
        const blob = await shrink(f);
        const r = await fetch("/api/admin/upload?filename=" + encodeURIComponent(f.name.replace(/\.[^.]+$/, "") + ".jpg"), { method: "POST", body: blob });
        const j = await r.json();
        if (!j.url) throw new Error(j.error);
        setD((x) => ({ ...x, products: x.products.map((p, k) => (k === i ? { ...p, images: [...p.images, j.url] } : p)) }));
      } catch (e) { return setMsg(e.message || "Upload failed."); }
    }
    setMsg("Photos added. Press Save changes to publish.");
  }

  async function save() {
    setBusy(true);
    const site = { ...d.site, codes: Object.fromEntries(codes.filter((c) => c.code).map((c) => [c.code, { type: c.type, value: c.value, expires: c.expires }])) };
    const r = await fetch("/api/admin/data", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ products: d.products, site }) });
    const j = await r.json();
    setMsg(r.ok ? "Saved. Your store is updated." : j.error || "Could not save.");
    setBusy(false);
  }

  if (state === "loading") return <main className="adm"><p>Loading...</p></main>;
  if (state === "login") return (
    <main className="adm narrow">
      <h1>VNESS admin</h1>
      <input type="password" placeholder="Admin password" value={pw} onChange={(e) => setPw(e.target.value)} onKeyDown={(e) => e.key === "Enter" && login()} />
      <button className="btn" onClick={login}>Log in</button>
      {msg && <p className="msg">{msg}</p>}
    </main>
  );

  const { products, site } = d;
  return (
    <main className="adm">
      <div className="abar">
        <h1>VNESS admin</h1>
        <span className="amsg">{msg}</span>
        <a href="/" target="_blank">View store</a>
        <button className="btn" disabled={busy} onClick={save}>{busy ? "Saving..." : "Save changes"}</button>
      </div>

      <h2>Products</h2>
      {products.map((p, i) => (
        <div className="prow" key={p.id}>
          <div className="pimgs">
            {p.images.map((u, k) => (
              <div className="thumb" key={u}>
                <img src={u} alt="" />
                <button title="Remove photo" onClick={() => upP(i, { images: p.images.filter((_, j) => j !== k) })}>×</button>
              </div>
            ))}
            <label className="addph">+ Photo<input type="file" accept="image/*" multiple hidden onChange={(e) => upload(i, e.target.files)} /></label>
          </div>
          <div className="pf">
            <input value={p.name} placeholder="Product name" onChange={(e) => upP(i, { name: e.target.value })} />
            <select value={p.category} onChange={(e) => upP(i, { category: e.target.value })}>{CATS.map((c) => <option key={c}>{c}</option>)}</select>
            <input type="number" min="0" value={p.price} placeholder="Price in ₦" onChange={(e) => upP(i, { price: Number(e.target.value) })} />
            <label className="chk"><input type="checkbox" checked={!!p.soldOut} onChange={(e) => upP(i, { soldOut: e.target.checked })} /> Sold out</label>
            <button className="del" onClick={() => confirm("Delete " + p.name + "?") && setD((x) => ({ ...x, products: x.products.filter((_, k) => k !== i) }))}>Delete</button>
          </div>
        </div>
      ))}
      <button className="ghost" onClick={() => setD((x) => ({ ...x, products: [{ id: "p" + Date.now(), name: "", category: "Necklaces", price: 0, images: [] }, ...x.products] }))}>+ Add product</button>

      <h2>Notice board</h2>
      <p className="hint">One message per line. They slide across the top of the store.</p>
      <textarea rows="4" value={site.notices.join("\n")} onChange={(e) => upS({ notices: e.target.value.split("\n") })} />

      <h2>Delivery and contact</h2>
      <div className="two">
        <label>Delivery fee (₦)<input type="number" min="0" value={site.deliveryFee} onChange={(e) => upS({ deliveryFee: Number(e.target.value) })} /></label>
        <label>Free delivery from (₦)<input type="number" min="0" value={site.freeDeliveryFrom} onChange={(e) => upS({ freeDeliveryFrom: Number(e.target.value) })} /></label>
        <label>WhatsApp number (like 2348012345678)<input value={site.whatsapp} onChange={(e) => upS({ whatsapp: e.target.value })} /></label>
      </div>

      <h2>Discount codes</h2>
      {codes.map((c, i) => (
        <div className="crow" key={i}>
          <input placeholder="CODE" value={c.code} onChange={(e) => upC(i, { code: e.target.value.toUpperCase() })} />
          <select value={c.type} onChange={(e) => upC(i, { type: e.target.value })}><option value="percent">% off</option><option value="fixed">₦ off</option></select>
          <input type="number" min="0" value={c.value} onChange={(e) => upC(i, { value: Number(e.target.value) })} />
          <input type="date" value={c.expires || ""} onChange={(e) => upC(i, { expires: e.target.value })} />
          <button className="del" onClick={() => setCodes((x) => x.filter((_, k) => k !== i))}>Remove</button>
        </div>
      ))}
      <button className="ghost" onClick={() => setCodes((c) => [...c, { code: "", type: "percent", value: 10, expires: "" }])}>+ Add code</button>
      <p className="hint">The date is the last day the code works. Leave it empty for no expiry.</p>
    </main>
  );
}
