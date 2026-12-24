"use client";
import { useState } from "react";
import BrandLogo from "./BrandLogo";
import BackButton from "./BackButton";

const naira = (value) => "₦" + Number(value || 0).toLocaleString("en-NG");
const labels = { pending: "Awaiting payment", confirmed: "Confirmed", processing: "Processing", shipped: "Shipped / with logistics", delivered: "Delivered", cancelled: "Cancelled" };

export default function TrackOrder({ initialOrder = "" }) {
  const [order, setOrder] = useState(initialOrder);
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError(""); setResult(null);
    try {
      const params = new URLSearchParams({ order: order.trim(), email: email.trim(), phone: phone.trim() });
      const response = await fetch("/api/orders/track?" + params.toString(), { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) setError(data.error || "Order could not be found.");
      else setResult(data.order);
    } catch { setError("Unable to check your order right now. Please try again."); }
    finally { setBusy(false); }
  }
  return <main className="track-page">
    <header className="track-head"><BackButton fallback="/" label="Back to store" /><a href="/"><BrandLogo variant="emblem" className="logo-emblem" alt="" /> VNESS</a><a href="/account">Account</a></header>
    <section className="track-panel">
      <p className="account-kicker">VNESS ORDER SUPPORT</p><h1>Track your order</h1>
      <p className="account-muted">Enter your order reference and the email or phone number used at checkout.</p>
      <form className="track-form" onSubmit={submit}>
        <label>Order reference<input required value={order} onChange={event=>setOrder(event.target.value)} placeholder="Paste your full order reference" /></label>
        <label>Email address<input type="email" value={email} onChange={event=>setEmail(event.target.value)} placeholder="Email used at checkout" /></label>
        <p className="account-muted track-or">Or use your phone number</p>
        <label>Phone number<input type="tel" value={phone} onChange={event=>setPhone(event.target.value)} placeholder="Phone used at checkout" /></label>
        {error && <p className="msg" role="alert">{error}</p>}
        <button className="btn" disabled={busy || (!email.trim() && !phone.trim())}>{busy ? "Checking..." : "Check order status"}</button>
      </form>
      {result && <article className="track-result">
        <div className="track-status"><span>Order status</span><strong>{labels[result.fulfillmentStatus] || result.fulfillmentStatus}</strong></div>
        <p className="account-muted">Payment: {result.status}</p>
        <p>Order placed: {new Date(result.createdAt).toLocaleString()}</p>
        <p>Estimated arrival: <strong>{result.estimatedDelivery ? new Date(result.estimatedDelivery + "T00:00:00").toLocaleDateString() : "Not available yet"}</strong></p>
        <h2>Items</h2>{result.items.map((item,index)=><div className="track-item" key={index}><strong>{item.qty} × {item.name}</strong><span>{naira(item.price * item.qty)}</span>{Object.entries(item.options || {}).map(([key,value])=><small key={key}>{key}: {value}</small>)}{(item.bundleItems || []).map(bundle=><small key={bundle.id}>Included: {bundle.name}</small>)}{(item.addons || []).map(addon=><small key={addon.id}>+ {addon.name}</small>)}</div>)}
        <div className="track-status"><span>Total</span><strong>{naira(result.total)}</strong></div>
        <p className="account-muted">Paid: {naira(result.amountPaid)} · Balance: {naira(result.balanceDue)}</p>
      </article>}
    </section>
  </main>;
}
