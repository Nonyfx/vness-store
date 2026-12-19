"use client";
import { useState, useMemo } from "react";
import { price } from "../lib/pricing";

const naira = (n) => "₦" + n.toLocaleString("en-NG");
const PAGE_SIZE = 24;

function Card({ p, add }) {
  const [i, setI] = useState(0);
  const imgs = p.images || [];
  return (
    <article className="card">
      <div className="img" onClick={() => setI((i + 1) % Math.max(imgs.length, 1))}>
        <span className="initial">{p.name[0]}</span>
        {imgs.length > 0 && (
          <img src={imgs[i]} alt={p.name} loading="lazy" decoding="async" onError={(e) => (e.currentTarget.style.display = "none")} />
        )}
        {imgs.length > 1 && <em>{i + 1}/{imgs.length}</em>}
      </div>
      <div className="info">
        <h3>{p.name}</h3>
        <p className="cat">{p.category}</p>
        <p className="price">{naira(p.price)}</p>
        <button disabled={p.soldOut} onClick={() => add(p.id)}>{p.soldOut ? "Sold out" : "Add to cart"}</button>
      </div>
    </article>
  );
}

export default function Shop({ data }) {
  const { products, site } = data;
  const categories = site.categories?.length ? site.categories : [...new Set(products.map((product) => product.category).filter(Boolean))];
  const [cat, setCat] = useState("All");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [cart, setCart] = useState([]);
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ name: "", email: "", phone: "", address: "" });
  const [code, setCode] = useState("");
  const [mode, setMode] = useState("online");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const add = (id) => {
    setCart((c) => (c.find((x) => x.id === id) ? c.map((x) => (x.id === id ? { ...x, qty: x.qty + 1 } : x)) : [...c, { id, qty: 1 }]));
    setOpen(true);
  };
  const chg = (id, d) => setCart((c) => c.map((x) => (x.id === id ? { ...x, qty: x.qty + d } : x)).filter((x) => x.qty > 0));
  const t = useMemo(() => price(cart, code, data), [cart, code]);
  const count = cart.reduce((s, x) => s + x.qty, 0);
  const list = products.filter((product) => (cat === "All" || product.category === cat) && (!search.trim() || product.name.toLowerCase().includes(search.trim().toLowerCase())));
  const pageCount = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const pageProducts = list.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const commitment = Math.min(t.total, Math.max(0, ...t.lines.map((line) => Math.max(0, line.commitmentFee == null ? Number(site.commitmentFee) || 5000 : Number(line.commitmentFee)))));
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function pay() {
    setMsg("");
    if (!f.name || !f.email || !f.phone || !f.address) return setMsg("Fill in your name, email, phone and address.");
    setBusy(true);
    try {
      const r = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...f, items: cart, code, mode }),
      });
      const d = await r.json();
      if (d.url) {
        window.location.href = d.url;
      } else if (d.free) {
        setCart([]);
        setMsg(`Order received${d.orderId ? ` (${d.orderId.slice(0, 8)})` : ""}. We will contact you to arrange delivery.`);
      } else setMsg(d.error || "Payment could not start. Try again.");
    } catch (e) {
      setMsg("Network error. Check your connection and try again.");
    }
    setBusy(false);
  }

  return (
    <>
      <div className="notice" aria-label="Store notices">
        <div className="track">
          {[...site.notices, ...site.notices].map((n, i) => <span key={i}>{n}</span>)}
        </div>
      </div>

      <header>
        <a className="logo" href="/">VNESS</a>
        <nav>{categories.slice(0, 4).map((category) => <a key={category} href="#shop" onClick={() => { setCat(category); setPage(0); }}>{category}</a>)}</nav>
        <a className="account-link" href="/account">Account</a>
        <button className="cartbtn" onClick={() => setOpen(true)}>Cart ({count})</button>
      </header>

      <section className="hero">
        <h1>Pieces worth noticing.</h1>
        <p>Gold chains, rings, watches and clothing, chosen with care and delivered across Nigeria.</p>
        <a className="btn" href="#shop">Shop the collection</a>
      </section>

      <section id="shop" className="shop">
        <div className="shop-tools">
          <div className="filters">
            {["All", ...categories].map((category) => (
              <button key={category} className={category === cat ? "on" : ""} onClick={() => { setCat(category); setPage(0); }}>{category}</button>
            ))}
          </div>
          <label className="store-search">Search products<input type="search" value={search} placeholder="Search the collection" onChange={(event) => { setSearch(event.target.value); setPage(0); }} /></label>
        </div>
        <p className="result-count">{list.length} {list.length === 1 ? "product" : "products"}</p>
        <div className="grid">{pageProducts.map((product) => <Card key={product.id} p={product} add={add} />)}</div>
        {list.length > 0 && <div className="pagination"><button disabled={page === 0} onClick={() => setPage((current) => Math.max(0, current - 1))}>Previous</button><span>Page {page + 1} of {pageCount}</span><button disabled={page + 1 >= pageCount} onClick={() => setPage((current) => Math.min(pageCount - 1, current + 1))}>Next</button></div>}
        {list.length === 0 && <p className="empty-results">No products match your search.</p>}
      </section>

      <footer>
        <span className="logo">VNESS</span>
        <p>© 2026 VNESS. Delivery across Nigeria. Pay by card, bank transfer or USSD with Paystack.</p>
      </footer>

      {open && <div className="scrim" onClick={() => setOpen(false)} />}
      <aside className={"drawer" + (open ? " show" : "")} aria-hidden={!open}>
        <div className="dhead"><h2>Your cart</h2><button onClick={() => setOpen(false)}>Close</button></div>
        {cart.length === 0 ? (
          <div className="empty"><p>{msg || "Your cart is empty. Pick something from the collection."}</p>{msg && <p className="msg" role="status">Order received. No WhatsApp redirect was opened.</p>}</div>
        ) : (
          <>
            {t.lines.map((l) => (
              <div className="line" key={l.id}>
                <div><strong>{l.name}</strong><small>{naira(l.price)}</small></div>
                <div className="qty">
                  <button type="button" aria-label={`Remove one ${l.name}`} onClick={() => chg(l.id, -1)}>−</button><span>{l.qty}</span><button type="button" aria-label={`Add one ${l.name}`} onClick={() => chg(l.id, 1)}>+</button>
                </div>
              </div>
            ))}
            <input placeholder="Discount code" value={code} onChange={(e) => setCode(e.target.value)} />
            {code && <small className={t.codeOk ? "ok" : "bad"}>{t.codeOk ? "Code applied" : "Code not valid or expired"}</small>}
            <div className="sum"><span>Subtotal</span><span>{naira(t.subtotal)}</span></div>
            {t.discount > 0 && <div className="sum"><span>Discount</span><span>−{naira(t.discount)}</span></div>}
            <div className="sum"><span>Delivery</span><span>{t.delivery ? naira(t.delivery) : "Free"}</span></div>
            <div className="sum total"><span>Total</span><span>{naira(t.total)}</span></div>

            <input placeholder="Full name" value={f.name} onChange={set("name")} />
            <input placeholder="Email" type="email" value={f.email} onChange={set("email")} />
            <input placeholder="Phone number" type="tel" value={f.phone} onChange={set("phone")} />
            <textarea placeholder="Delivery address" rows="2" value={f.address} onChange={set("address")} />

            <div className="modes">
              <label><input type="radio" checked={mode === "online"} onChange={() => setMode("online")} /> Pay in full now ({naira(t.total)})</label>
              <label><input type="radio" checked={mode === "pod"} onChange={() => setMode("pod")} /> Pay on delivery (commitment fee {naira(commitment)} now, {naira(Math.max(0, t.total - commitment))} on arrival)</label>
            </div>
            {msg && <p className="msg">{msg}</p>}
            <button className="btn full" disabled={busy} onClick={pay}>{busy ? "Please wait..." : "Checkout with Paystack"}</button>
          </>
        )}
      </aside>
    </>
  );
}
