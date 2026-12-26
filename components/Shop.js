"use client";
import { useEffect, useRef, useState, useMemo } from "react";
import { price } from "../lib/pricing";
import { CART_STORAGE_KEY } from "../lib/cart-storage";
import { whatsappLink } from "../lib/whatsapp";
import { normalizeMedia } from "../lib/media";
import WhatsAppIcon from "./WhatsAppIcon";
import WhatsAppFab from "./WhatsAppFab";
import BrandLogo from "./BrandLogo";
import ProductViewer from "./ProductViewer";
import CardDescription from "./CardDescription";
import { AccountIcon, EyeIcon, MuteIcon, PlayIcon, SoundIcon } from "./MediaIcons";

const naira = (n) => "₦" + n.toLocaleString("en-NG");
const PAGE_SIZE = 24;
const MIN_TRANSFER = 100;

function Card({ p, add, onView, viewerOpen }) {
  const media = useMemo(() => normalizeMedia(p), [p]);
  const [mediaIndex, setMediaIndex] = useState(0);
  const [selectedBundleItems, setSelectedBundleItems] = useState(() => (p.bundleItems || []).map((item) => item.id));
  const [selectedOptions, setSelectedOptions] = useState(() => Object.fromEntries((p.variants || []).map((group) => [group.name, group.options?.[0]?.label || ""])));
  const defaultOptions = selectedOptions;
  const bundleTotal = Math.max(0, Number(p.price || 0) - (p.bundleItems || []).filter((item) => !selectedBundleItems.includes(item.id)).reduce((sum, item) => sum + Number(item.price || 0), 0));
  const variantTotal = (p.variants || []).reduce((sum, group) => sum + (Number(group.options?.find((option) => option.label === defaultOptions[group.name])?.price) || 0), 0);
  const cardTotal = bundleTotal + variantTotal;
  const unavailableAtZero = cardTotal <= 0;
  const current = media[mediaIndex] || null;
  const isVideo = current?.type === "video";
  const frameRef = useRef(null);
  const videoRef = useRef(null);
  const [muted, setMuted] = useState(true);
  const [inView, setInView] = useState(false);
  const [autoplay, setAutoplay] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [needsTap, setNeedsTap] = useState(false);

  useEffect(() => { setMediaIndex(0); setSelectedBundleItems((p.bundleItems || []).map((item) => item.id)); setSelectedOptions(Object.fromEntries((p.variants || []).map((group) => [group.name, group.options?.[0]?.label || ""]))); }, [p.id, media.length, p.bundleItems, p.variants]);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setAutoplay(!query.matches);
    update();
    query.addEventListener?.("change", update);
    return () => query.removeEventListener?.("change", update);
  }, []);
  useEffect(() => {
    if (!isVideo) { setInView(false); setPlaying(false); return; }
    const node = frameRef.current;
    if (!node || typeof IntersectionObserver === "undefined") { setInView(true); return; }
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) setInView(entry.isIntersecting);
    }, { threshold: 0.5 });
    observer.observe(node);
    return () => observer.disconnect();
  }, [isVideo, mediaIndex]);
  useEffect(() => { if (videoRef.current) videoRef.current.muted = muted; }, [muted, isVideo, mediaIndex]);
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    let cancelled = false;
    if (inView && autoplay && !viewerOpen) {
      video.play().then(() => { if (!cancelled) setNeedsTap(false); }).catch(() => { if (!cancelled) setNeedsTap(true); });
    } else video.pause();
    return () => { cancelled = true; };
  }, [inView, autoplay, viewerOpen, isVideo, mediaIndex]);
  const openViewer = () => { if (media.length) onView(mediaIndex); };
  const move = (step) => setMediaIndex((value) => (value + step + media.length) % media.length);
  const showPlay = isVideo && !playing && (!autoplay || needsTap);
  function playVideo() {
    if (!videoRef.current) return;
    videoRef.current.play().then(() => setNeedsTap(false)).catch(() => setNeedsTap(true));
  }

  return (
    <article className="card">
      <div className={"img" + (isVideo ? " video" : "")} ref={frameRef}>
        {!current && <span className="initial">{p.name[0]}</span>}
        {current?.type === "image" && <img key={current.url} src={current.url} alt={p.name} loading="lazy" decoding="async" onError={(event) => (event.currentTarget.style.display = "none")} />}
        {isVideo && <video key={current.url} ref={videoRef} src={current.url} muted={muted} loop playsInline preload="metadata" aria-label={`${p.name} video`} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onError={(event) => (event.currentTarget.style.display = "none")} />}
        <button type="button" className="media-open" onClick={openViewer} disabled={!media.length} aria-label={`Open ${p.name} product photos`}>
          {media.length > 0 && <span className="view-pill"><EyeIcon /> View</span>}
        </button>
        {isVideo && <button type="button" className="mute-btn" onClick={() => setMuted((value) => !value)} aria-label={muted ? "Unmute video" : "Mute video"} aria-pressed={!muted}>{muted ? <MuteIcon /> : <SoundIcon />}</button>}
        {isVideo && showPlay && <button type="button" className="play-btn" onClick={playVideo} aria-label={`Play ${p.name} video`}><PlayIcon /></button>}
        {isVideo && <span className="media-badge">Video</span>}
        {media.length > 1 && <>
          <button type="button" className="card-media-nav prev" onClick={(event) => { event.stopPropagation(); move(-1); }} aria-label="Previous product photo">‹</button>
          <button type="button" className="card-media-nav next" onClick={(event) => { event.stopPropagation(); move(1); }} aria-label="Next product photo">›</button>
          <div className="card-media-dots" aria-label={`Photo ${mediaIndex + 1} of ${media.length}`}>
            {media.map((item, index) => <button key={item.type + item.url} type="button" className={index === mediaIndex ? "active" : ""} onClick={(event) => { event.stopPropagation(); setMediaIndex(index); }} aria-label={`Show photo ${index + 1}`} aria-current={index === mediaIndex ? "true" : undefined} />)}
          </div>
        </>}
      </div>
      <div className="info">
        <h3><a className="title-link" href={`/product/${encodeURIComponent(p.id)}`}>{p.name}</a></h3>
        <CardDescription text={p.description} />
        <p className="cat">{(p.categories || [p.category]).filter(Boolean).join(" · ")}</p>
        {(p.variants || []).map((group) => <label className="card-variant-choice" key={group.name}><span>{group.name}</span><select value={selectedOptions[group.name] || ""} onChange={(event) => setSelectedOptions((current) => ({ ...current, [group.name]: event.target.value }))}>{(group.options || []).map((option) => <option key={option.label} value={option.label}>{option.label}{Number(option.price) ? " (+" + naira(Number(option.price)) + ")" : ""}</option>)}</select></label>)}
        {(p.bundleItems || []).length > 0 && <div className="card-bundle-items"><strong>Included items — untick to remove</strong>{(p.bundleItems || []).map((item) => <label key={item.id}><input type="checkbox" checked={selectedBundleItems.includes(item.id)} onChange={(event) => setSelectedBundleItems((current) => event.target.checked ? [...current, item.id] : current.filter((id) => id !== item.id))} /><span>{item.name}</span><small>{naira(item.price)}</small></label>)}</div>}
        <p className="price">{naira(cardTotal)}</p>
        <div className="card-actions">
          <a className="view-btn" href={`/product/${encodeURIComponent(p.id)}`}>Product details</a>
          <button type="button" className="add-btn" disabled={p.soldOut || unavailableAtZero} aria-disabled={p.soldOut || unavailableAtZero} title={unavailableAtZero ? "Select at least one included item before adding to cart" : undefined} onClick={() => { if (!p.soldOut && !unavailableAtZero) add(p.id, selectedOptions, [], selectedBundleItems); }}>{p.soldOut ? "Sold out" : unavailableAtZero ? "Select an item" : "Add to cart"}</button>
        </div>
      </div>
    </article>
  );
}
export default function Shop({ data }) {
  const { products, site } = data;
  const categories = site.categories?.length ? site.categories : [...new Set(products.map((product) => product.category).filter(Boolean))];
  const [cat, setCat] = useState("All");
  const [page, setPage] = useState(0);
  const [cart, setCart] = useState([]);
  const [cartReady, setCartReady] = useState(false);
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ name: "", email: "", phone: "", address: "" });
  const [code, setCode] = useState("");
  const [mode, setMode] = useState("online");
  const [payMethod, setPayMethod] = useState("transfer");
  const [transfer, setTransfer] = useState(null);
  const [transferState, setTransferState] = useState("idle");
  const [transferMsg, setTransferMsg] = useState("");
  const [copied, setCopied] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [viewer, setViewer] = useState(null);
  const [showTopButton, setShowTopButton] = useState(false);
  const viewing = viewer ? products.find((product) => product.id === viewer.productId) : null;
  const viewingMedia = useMemo(() => (viewing ? normalizeMedia(viewing) : []), [viewing]);

  const cartKey = (item) => {
    const product = products.find((entry) => entry.id === item.id);
    const rawOptions = item.options && typeof item.options === "object" ? item.options : {};
    const options = Object.fromEntries((product?.variants || []).map((group) => [group.name, rawOptions[group.name] || group.options?.[0]?.label || ""]));
    const bundleIds = (item.bundleItems || (product?.bundleItems || []).map((entry) => entry.id)).map((entry) => typeof entry === "string" ? entry : entry?.id).filter(Boolean).sort();
    const addonIds = (item.addons || []).map((entry) => typeof entry === "string" ? entry : entry?.id).filter(Boolean).sort();
    return item.id + "|" + JSON.stringify(options) + "|" + JSON.stringify(bundleIds) + "|" + JSON.stringify(addonIds);
  };
  const add = (id, options = {}, addons = [], bundleItems) => {
    const product = products.find((item) => item.id === id);
    const entry = { id, qty: 1, options, addons, bundleItems: bundleItems || (product?.bundleItems || []).map((item) => item.id) };
    const key = cartKey(entry);
    setCart((current) => current.some((item) => cartKey(item) === key) ? current.map((item) => cartKey(item) === key ? { ...item, qty: item.qty + 1 } : item) : [...current, entry]);
    setOpen(true);
  };
  const chg = (key, delta) => setCart((current) => current.map((item) => cartKey(item) === key ? { ...item, qty: item.qty + delta } : item).filter((item) => item.qty > 0));
  const removeLine = (key) => setCart((current) => current.filter((item) => cartKey(item) !== key));
  const setLineAddons = (key, addonId, checked) => setCart((current) => current.map((item) => { if (cartKey(item) !== key) return item; const selected = new Set(item.addons || []); if (checked) selected.add(addonId); else selected.delete(addonId); return { ...item, addons: [...selected] }; }));
  const t = useMemo(() => price(cart, code, data), [cart, code]);
  const count = cart.reduce((s, x) => s + x.qty, 0);
  const list = products.filter((product) => cat === "All" || (product.categories || [product.category]).includes(cat));
  const pageCount = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const pageProducts = list.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const podAvailable = t.lines.length > 0 && t.lines.every((line) => line.paymentOnDelivery !== false);
  const commitment = Math.min(t.total, Math.max(0, ...t.lines.map((line) => Math.max(0, line.commitmentFee == null ? (Number.isFinite(Number(site.commitmentFee)) ? Number(site.commitmentFee) : 5000) : Number(line.commitmentFee)))));
  const effectiveMode = podAvailable ? mode : "online";
  const amountDue = effectiveMode === "pod" ? commitment : t.total;
  const transferEligible = amountDue >= MIN_TRANSFER;
  const activePayMethod = payMethod === "transfer" && !transferEligible ? "checkout" : payMethod;
  const secondsLeft = transfer?.expiresAt ? Math.max(0, Math.floor((new Date(transfer.expiresAt).getTime() - now) / 1000)) : 0;
  const timeLabel = `${String(Math.floor(secondsLeft / 60)).padStart(2, "0")}:${String(secondsLeft % 60).padStart(2, "0")}`;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const waLink = whatsappLink(site, "Hello VNESS, I have a question about your store.");

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [page, cat]);

  useEffect(() => {
    const onScroll = () => setShowTopButton(window.scrollY > 450);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!cartReady) return;
    const params = new URLSearchParams(window.location.search);
    const productId = params.get("add");
    if (!productId) return;
    const product = products.find((item) => item.id === productId && !item.soldOut);
    let options = {}, addons = [], bundleItems;
    try { options = JSON.parse(params.get("options") || "{}"); addons = JSON.parse(params.get("addons") || "[]"); bundleItems = JSON.parse(params.get("bundleItems") || "null"); } catch {}
    if (product) add(product.id, options, Array.isArray(addons) ? addons : [], Array.isArray(bundleItems) ? bundleItems : undefined);
    window.history.replaceState({}, "", window.location.pathname + window.location.hash);
  }, [cartReady]);
  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(CART_STORAGE_KEY) || "null");
      if (saved && Array.isArray(saved.items)) {
        const restored = saved.items
          .filter((item) => item && typeof item.id === "string" && products.some((product) => product.id === item.id && !product.soldOut))
          .map((item) => ({ id: item.id, qty: Math.max(1, Math.min(20, Number(item.qty) | 0)), options: item.options && typeof item.options === "object" ? item.options : {}, addons: [], bundleItems: Array.isArray(item.bundleItems) ? item.bundleItems : (products.find((product) => product.id === item.id)?.bundleItems || []).map((entry) => entry.id) }));
        if (restored.length) setCart(restored);
        if (typeof saved.code === "string") setCode(saved.code);
      }
    } catch {}
    setCartReady(true);
  }, []);

  useEffect(() => {
    if (!cartReady) return;
    try { window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify({ items: cart, code })); } catch {}
  }, [cart, code, cartReady]);

  useEffect(() => {
    if (!transfer || transferState !== "pending") return;
    let cancelled = false;
    async function check() {
      try {
        const r = await fetch(`/api/checkout/status?order=${encodeURIComponent(transfer.orderId)}`, { cache: "no-store" });
        const d = await r.json();
        if (cancelled) return;
        if (d.status === "paid") { setTransferState("paid"); setCart([]); setMsg(""); }
        else if (d.status === "expired") setTransferState("expired");
        else if (d.status === "failed") { setTransferState("failed"); setTransferMsg(d.reason || "The transfer could not be confirmed."); }
      } catch {}
    }
    check();
    const id = setInterval(check, 5000);
    return () => { cancelled = true; clearInterval(id); };
  }, [transfer, transferState]);

  useEffect(() => {
    if (!transfer || transferState !== "pending") return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [transfer, transferState]);

  async function pay() {
    setMsg("");
    if (!f.name || !f.email || !f.phone || !f.address) return setMsg("Fill in your name, email, phone and address.");
    if (activePayMethod === "transfer" && !transferEligible) return setMsg("Bank transfer needs a payment of at least ₦100. Pay by card or USSD instead.");
    setBusy(true);
    try {
      const r = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...f, items: cart, code, mode: effectiveMode, paymentMethod: activePayMethod }),
      });
      const d = await r.json();
      if (d.transfer) {
        setTransfer(d.transfer);
        setTransferState("pending");
        setTransferMsg("");
        setCopied(false);
        setNow(Date.now());
      } else if (d.url) {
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

  async function copyAccount() {
    try {
      await navigator.clipboard.writeText(transfer.accountNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setTransferMsg("Could not copy automatically. Select the account number and copy it.");
    }
  }

  function resetTransfer() {
    setTransfer(null);
    setTransferState("idle");
    setTransferMsg("");
    setCopied(false);
  }

  return (
    <>
      <div className="notice" aria-label="Store notices">
        <div className="track">
          {[...site.notices, ...site.notices].map((n, i) => <span key={i}>{n}</span>)}
        </div>
      </div>

      <header className="site-head">
        <div className="head-brand">
          <a className="logo" href="/"><BrandLogo variant="emblem" className="logo-emblem" alt="" /><span>VNESS</span></a>
          <nav>
            {categories.slice(0, 5).map((category) => <a key={category} href="#shop" onClick={() => { setCat(category); setPage(0); }}>{category}</a>)}
            
          </nav>
        </div>
        <a className="account-link" href="/account"><AccountIcon /> Account</a>
        <button className="cartbtn" onClick={() => setOpen(true)}>Cart ({count})</button>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <h1 className="hero-tagline">Wear. Shine. Stand out.</h1>
          <p>Hand-picked pieces for everyday shine — delivered across Nigeria.</p>
          <a className="btn" href="#shop">Shop the collection</a>
        </div>
        <BrandLogo variant="full" className="hero-logo" alt="VNESS crest" fx shine={false} />
      </section>

      <section id="shop" className="shop">
        <div className="shop-tools">
          <div className="filters">
            {["All", ...categories].map((category) => (
              <button key={category} className={category === cat ? "on" : ""} onClick={() => { setCat(category); setPage(0); }}>{category}</button>
            ))}
          </div>
        </div>
        <div className="grid">{pageProducts.map((product) => <Card key={product.id} p={product} add={add} onView={(index) => setViewer({ productId: product.id, index })} viewerOpen={!!viewer} />)}</div>
        {list.length > 0 && <div className="pagination"><button disabled={page === 0} onClick={() => setPage((current) => Math.max(0, current - 1))}>Previous</button><span>Page {page + 1} of {pageCount}</span><button disabled={page + 1 >= pageCount} onClick={() => setPage((current) => Math.min(pageCount - 1, current + 1))}>Next</button></div>}
        {list.length === 0 && <p className="empty-results">New pieces are coming soon. Please check back shortly.</p>}
      </section>

      <footer>
        <BrandLogo variant="full" className="footer-logo" alt="VNESS crest" />
        <p>© 2026 VNESS. Delivery across Nigeria. Pay by card, bank transfer or USSD with Paystack.</p>
        {site.about?.enabled && <p className="footer-about"><a href="/about">About VNESS, delivery &amp; returns</a></p>}
        {waLink && <a className="wa-link" href={waLink} target="_blank" rel="noreferrer"><WhatsAppIcon /> Questions? Chat with us on WhatsApp</a>}
      </footer>

      {open && <div className="scrim" onClick={() => setOpen(false)} />}
      <aside className={"drawer" + (open ? " show" : "")} aria-hidden={!open}>
        <div className="dhead"><h2>{transfer ? "Bank transfer" : "Your cart"}</h2><button onClick={() => setOpen(false)}>Close</button></div>
        {transfer ? (
          <div className="transfer" aria-live="polite">
            {transferState === "paid" ? (
              <>
                <h3>Payment confirmed</h3>
                <p className="ok">We received your transfer. Your order is saved and we will contact you to confirm delivery.</p>
                <a className="btn full" href={`/success?order=${encodeURIComponent(transfer.orderId)}&reference=${encodeURIComponent(transfer.reference)}`}>View order</a>
                <button className="ghost" onClick={() => { resetTransfer(); setOpen(false); }}>Continue shopping</button>
              </>
            ) : transferState === "expired" ? (
              <>
                <h3>Account expired</h3>
                <p className="msg">This account number has expired. Get a new one to continue.</p>
                <button className="btn full" disabled={busy} onClick={pay}>{busy ? "Please wait..." : "Get a new account number"}</button>
                <button className="ghost" onClick={() => { resetTransfer(); setPayMethod("checkout"); }}>Pay by card or USSD instead</button>
              </>
            ) : transferState === "failed" ? (
              <>
                <h3>Transfer not confirmed</h3>
                <p className="msg">{transferMsg || "The transfer could not be confirmed."}</p>
                <button className="btn full" disabled={busy} onClick={pay}>{busy ? "Please wait..." : "Try again"}</button>
                <button className="ghost" onClick={() => { resetTransfer(); setPayMethod("checkout"); }}>Pay by card or USSD instead</button>
              </>
            ) : (
              <>
                <h3>Transfer {naira(transfer.amount)}</h3>
                <p className="transfer-amount">Send the exact amount to this Paystack account number:</p>
                <div className="transfer-row"><span>Bank</span><strong>{transfer.bankName || "Paystack partner bank"}</strong></div>
                <div className="transfer-row"><span>Account number</span><span className="transfer-account">{transfer.accountNumber}</span></div>
                <div className="transfer-row"><span>Account name</span><strong>{transfer.accountName || "VNESS"}</strong></div>
                <button type="button" className="transfer-copy" onClick={copyAccount}>{copied ? "Copied" : "Copy account number"}</button>
                <p className="transfer-timer">Account expires in {timeLabel}. A different amount is rejected automatically.</p>
                <p className="hint">We check for your transfer automatically. You can close this panel and come back before the account expires.</p>
                {transferMsg && <p className="msg">{transferMsg}</p>}
                <button className="ghost" onClick={resetTransfer}>Choose another payment method</button>
              </>
            )}
          </div>
        ) : cart.length === 0 ? (
          <div className="empty"><BrandLogo variant="full" className="empty-logo" alt="" /><p>{msg || "Your cart is empty. Pick something from the collection."}</p>{msg && <p className="msg" role="status">Order received. No WhatsApp redirect was opened.</p>}</div>
        ) : (
          <>
            {t.lines.map((l) => (
              <div className="line" key={cartKey(l)}>
                <div><strong>{l.name}</strong><small>{Object.entries(l.options || {}).map(([name,value]) => name + ": " + value).join(" · ")}{l.bundleItems?.length ? " · " + l.bundleItems.map(item => item.name).join(", ") : ""}</small>{(products.find((product) => product.id === l.id)?.addons || []).length > 0 && <div className="checkout-optional-extras"><strong>Optional extras</strong>{(products.find((product) => product.id === l.id)?.addons || []).map((extra) => <label key={extra.id}><input type="checkbox" checked={(l.addons || []).includes(extra.id)} onChange={(event) => setLineAddons(cartKey(l), extra.id, event.target.checked)} /><span>{extra.name}</span><small>{naira(extra.price)}</small></label>)}</div>}<small>{naira(l.unitPrice)} each · {naira(l.lineTotal)} total</small></div>
                <div className="cart-line-controls"><div className="qty">
                  <button type="button" aria-label={`Reduce quantity of ${l.name}`} onClick={() => chg(cartKey(l), -1)}>−</button><span>{l.qty}</span><button type="button" aria-label={`Add one ${l.name}`} onClick={() => chg(cartKey(l), 1)}>+</button>
                </div><button type="button" className="cart-remove" aria-label={`Remove ${l.name} from cart`} title="Remove this item" onClick={() => removeLine(cartKey(l))}>×</button></div>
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
            <label className="field">
              <span>Delivery address</span>
              <textarea rows="3" placeholder="House number, street, area, city and state" value={f.address} onChange={set("address")} />
            </label>

            <div className="modes">
              <label><input type="radio" name="paymode" checked={mode === "online"} onChange={() => setMode("online")} /> Pay in full now ({naira(t.total)})</label>
              {podAvailable && <label><input type="radio" name="paymode" checked={effectiveMode === "pod"} onChange={() => setMode("pod")} /> {commitment > 0 ? `Pay on delivery — commitment fee ${naira(commitment)} now, ${naira(Math.max(0, t.total - commitment))} on arrival` : "Pay on delivery — pay on arrival"}</label>}{!podAvailable && <p className="hint">Pay on delivery is not available for one or more products in this cart.</p>}
            </div>
            <div className="pay-method">
              <h3>Payment method</h3>
              <p className="hint">Choose how you want to pay</p>
              <div className="modes">
                <label><input type="radio" name="paymethod" checked={activePayMethod === "checkout"} onChange={() => setPayMethod("checkout")} /> Card, USSD or bank transfer on Paystack</label>
                <label><input type="radio" name="paymethod" checked={activePayMethod === "transfer"} disabled={!transferEligible} onChange={() => setPayMethod("transfer")} /> Bank transfer — get account number here</label>
              </div>
              {!transferEligible && <p className="hint">Paystack bank transfer needs at least ₦100. Pay by card or USSD, or increase the amount.</p>}
            </div>
            {msg && <p className="msg">{msg}</p>}
            <button className="btn full" disabled={busy || (activePayMethod === "transfer" && !transferEligible)} onClick={pay}>
              {busy ? "Please wait..." : activePayMethod === "transfer" ? "Get bank transfer account number" : "Checkout with Paystack"}
            </button>
          </>
        )}
        {waLink && <a className="wa-help" href={waLink} target="_blank" rel="noreferrer"><WhatsAppIcon /> Questions? Chat on WhatsApp</a>}
      </aside>
      {waLink && <WhatsAppFab href={waLink} />}
      {showTopButton && <button type="button" className="back-to-top" aria-label="Back to top" title="Back to top" onClick={() => window.scrollTo({ top: 0, left: 0, behavior: "smooth" })}>↑</button>}
      {viewing && viewingMedia.length > 0 && (
        <ProductViewer
          key={viewing.id}
          product={viewing}
          media={viewingMedia}
          startIndex={viewer.index}
          onClose={() => setViewer(null)}
          onAdd={() => { add(viewing.id); setViewer(null); }}
        />
      )}
    </>
  );
}
