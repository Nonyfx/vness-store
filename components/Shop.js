"use client";
import { useState, useMemo } from "react";
import { price } from "../lib/pricing";

const naira = (n) => "₦" + n.toLocaleString("en-NG");
const cats = ["All", "Necklaces", "Rings", "Watches", "Clothing"];

function Card({ p, add }) {
  const [i, setI] = useState(0);
  const imgs = p.images || [];
  return (
    <article className="card">
      <div className="img" onClick={() => setI((i + 1) % Math.max(imgs.length, 1))}>
        <span className="initial">{p.name[0]}</span>
        {imgs.length > 0 && (
          <img src={imgs[i]} alt={p.name} onError={(e) => (e.currentTarget.style.display = "none")} />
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
  const [cat, setCat] = useState("All");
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
  const list = products.filter((p) => cat === "All" || p.category === cat);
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
        const text = "New VNESS order\n" + t.lines.map((l) => l.qty + " x " + l.name).join("\n") +
          "\nTotal: " + naira(t.total) + " (pay on delivery)\nName: " + f.name + "\nPhone: " + f.phone + "\nAddress: " + f.address;
        window.open("https://wa.me/" + site.whatsapp + "?text=" + encodeURIComponent(text), "_blank");
        setCart([]);
        setMsg("Order sent on WhatsApp. We will confirm shortly.");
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
        <nav>{cats.slice(1).map((c) => <a key={c} href="#shop" onClick={() => setCat(c)}>{c}</a>)}</nav>
        <button className="cartbtn" onClick={() => setOpen(true)}>Cart ({count})</button>
      </header>

      <section className="hero">
        <h1>Pieces worth noticing.</h1>
        <p>Gold chains, rings, watches and clothing, chosen with care and delivered across Nigeria.</p>
        <a className="btn" href="#shop">Shop the collection</a>
      </section>

      <section id="shop" className="shop">
        <div className="filters">
          {cats.map((c) => (
            <button key={c} className={c === cat ? "on" : ""} onClick={() => setCat(c)}>{c}</button>
          ))}
        </div>
        <div className="grid">{list.map((p) => <Card key={p.id} p={p} add={add} />)}</div>
      </section>

      <footer>
        <span className="logo">VNESS</span>
        <p>© 2026 VNESS. Delivery across Nigeria. Pay by card, bank transfer or USSD with Paystack.</p>
      </footer>

      {open && <div className="scrim" onClick={() => setOpen(false)} />}
      <aside className={"drawer" + (open ? " show" : "")} aria-hidden={!open}>
        <div className="dhead"><h2>Your cart</h2><button onClick={() => setOpen(false)}>Close</button></div>
        {cart.length === 0 ? (
          <p className="empty">Your cart is empty. Pick something from the collection.</p>
        ) : (
          <>
            {t.lines.map((l) => (
              <div className="line" key={l.id}>
                <div><strong>{l.name}</strong><small>{naira(l.price)}</small></div>
                <div className="qty">
                  <button onClick={() => chg(l.id, -1)}>−</button><span>{l.qty}</span><button onClick={() => chg(l.id, 1)}>+</button>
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
              <label><input type="radio" checked={mode === "pod"} onChange={() => setMode("pod")} /> Pay on delivery (pay {t.delivery ? naira(t.delivery) : "nothing"} now, {naira(t.total - t.delivery)} on arrival)</label>
            </div>
            {msg && <p className="msg">{msg}</p>}
            <button className="btn full" disabled={busy} onClick={pay}>{busy ? "Please wait..." : "Checkout with Paystack"}</button>
          </>
        )}
      </aside>
    </>
  );
}
