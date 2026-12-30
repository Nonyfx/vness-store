"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import OrdersPanel from "../../components/admin/OrdersPanel";
import ProductsPanel from "../../components/admin/ProductsPanel";
import { AboutPanel, CategoriesPanel, DeliveryPanel, DiscountCodesPanel, NoticePanel } from "../../components/admin/SitePanels";
import BrandLogo from "../../components/BrandLogo";
import BackButton from "../../components/BackButton";
import defaultSite from "../../data/site.json";
import { normalizeMedia, withMedia } from "../../lib/media";

const SECTIONS = [
  { id: "orders", label: "Orders", keywords: "orders order sales customers purchases buyers" },
  { id: "products", label: "Products", keywords: "products product items catalog photos videos price sold out stock" },
  { id: "notices", label: "Notice board", keywords: "notice board announcements messages banner ticker" },
  { id: "delivery", label: "Delivery & contact", keywords: "delivery fee pay on delivery commitment whatsapp contact phone number" },
  { id: "about", label: "About page", keywords: "about page delivery policy returns refund shipping story info hide show toggle" },
  { id: "categories", label: "Product categories", keywords: "categories category collections" },
  { id: "codes", label: "Discount codes", keywords: "discount codes coupon promo voucher" },
];

export default function Admin() {
  const [state, setState] = useState("loading");
  const [d, setD] = useState(null);
  const [codes, setCodes] = useState([]);
  const [orders, setOrders] = useState([]);
  const [orderError, setOrderError] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [restoringMedia, setRestoringMedia] = useState(false);
  const [tab, setTab] = useState("orders");
  const [jump, setJump] = useState("");
  const [dirty, setDirty] = useState(false);
  const loaded = useRef(false);

  async function load() {
    const response = await fetch("/api/admin/data");
    if (response.status === 401) return setState("login");
    const data = await response.json();
    const aboutDefaults = defaultSite.about;
    const site = { categories: ["Necklaces", "Rings", "Watches", "Clothing"], commitmentFee: 5000, freeDeliveryEnabled: true, ...data.site, about: { ...aboutDefaults, ...(data.site.about || {}), story: data.site.about?.story || aboutDefaults.story, delivery: data.site.about?.delivery || aboutDefaults.delivery, returns: data.site.about?.returns || aboutDefaults.returns } };
    setD({ products: data.products.map(withMedia), site, storageAvailable: data.storageAvailable !== false });
    setCodes(Object.entries(site.codes || {}).map(([code, value]) => ({ code, ...value })));
    const ordersResponse = await fetch("/api/admin/orders");
    const ordersData = await ordersResponse.json();
    if (ordersResponse.ok) { setOrders(ordersData.orders || []); setOrderError(""); }
    else setOrderError(ordersData.error || "Could not load orders.");
    setDirty(false);
    setState("ready");
  }
  useEffect(() => {
    if (loaded.current) return;
    loaded.current = true;
    load();
  }, []);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const upP = (index, patch) => { setDirty(true); setD((current) => ({ ...current, products: current.products.map((product, key) => key === index ? { ...product, ...patch } : product) })); };
  const upS = (patch) => { setDirty(true); setD((current) => ({ ...current, site: { ...current.site, ...patch } })); };
  const upC = (index, patch) => { setDirty(true); setCodes((current) => current.map((code, key) => key === index ? { ...code, ...patch } : code)); };
  const appendMedia = (index, type, url) => { setDirty(true); setD((current) => ({ ...current, products: current.products.map((product, key) => key === index ? withMedia({ ...product, media: [...normalizeMedia(product), { type, url }] }) : product) })); };
  const removeMedia = (index, mediaIndex) => { setDirty(true); setD((current) => ({ ...current, products: current.products.map((product, key) => key === index ? withMedia({ ...product, media: normalizeMedia(product).filter((_, i) => i !== mediaIndex) }) : product) })); };
  const makeCover = (index, mediaIndex) => { setDirty(true); setD((current) => ({ ...current, products: current.products.map((product, key) => { if (key !== index) return product; const media = normalizeMedia(product); const item = media[mediaIndex]; if (!item) return product; return withMedia({ ...product, media: [item, ...media.filter((_, i) => i !== mediaIndex)] }); }) })); };
  const addProduct = () => { setDirty(true); setD((current) => ({ ...current, products: [{ id: "p" + Date.now(), name: "", category: current.site.categories[0], price: 0, commitmentFee: null, images: [], videos: [], media: [], variants: [{ name: "Boxes", options: [{ label: "Free box (worth ₦2,000)", price: 0 }, { label: "Package box", price: 7500 }, { label: "Classic box", price: 15000 }, { label: "Luxury box", price: 45000 }] }] }, ...current.products] })); setTab("products"); };
  const deleteProduct = (index) => { setDirty(true); setD((current) => ({ ...current, products: current.products.filter((_, key) => key !== index) })); };

  async function save() {
    setBusy(true);
    const site = {
      ...d.site,
      categories: d.site.categories.map((category) => category.trim()).filter(Boolean),
      codes: Object.fromEntries(codes.filter((code) => code.code).map(({ code, type, value, expires }) => [code, { type, value, expires }])),
    };
    try {
      const response = await fetch("/api/admin/data", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ products: d.products, site }) });
      const result = await response.json();
      if (response.ok) setDirty(false);
      setMsg(response.ok ? "Saved. Your store is updated." : result.error || "Could not save.");
    } catch {
      setMsg("Save failed because the server could not be reached. Keep this page open and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function restoreMedia() {
    if (dirty) {
      setMsg("Please save or discard your unsaved product changes before restoring media.");
      return;
    }
    setRestoringMedia(true);
    setMsg("Checking old product media and starting restoration...");
    let migrated = 0;
    try {
      for (let attempt = 0; attempt < 120; attempt += 1) {
        const response = await fetch("/api/admin/migrate-media", { method: "POST", cache: "no-store" });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) {
          const stage = result.stage ? " (" + result.stage + ")" : "";
          throw new Error((result.error || "Media restoration failed.") + stage);
        }
        if (result.done) {
          setMsg(result.message || "All product media has been restored. Refreshing catalogue...");
          await load();
          setMsg("Media restoration complete. Reload the storefront to see the restored images and videos.");
          return;
        }
        if (result.ok) {
          migrated += 1;
          setMsg("Restoring product media: " + migrated + " file(s) copied. Please keep this page open.");
        } else {
          throw new Error(result.message || "Media restoration stopped unexpectedly.");
        }
      }
      throw new Error("Restoration paused after 120 files. Click Restore again to continue.");
    } catch (error) {
      setMsg("Media restoration stopped after " + migrated + " file(s): " + (error?.message || "Unknown error"));
    } finally {
      setRestoringMedia(false);
    }
  }

  async function setFulfillment(order, status, estimatedDelivery = order.estimatedDelivery || "") {
    const response = await fetch("/api/admin/orders", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: order.id, status, estimatedDelivery }) });
    const result = await response.json();
    if (!response.ok) return setMsg(result.error || "Could not update order.");
    setOrders((current) => current.map((item) => item.id === order.id ? result.order : item));
  }

  const matches = useMemo(() => {
    const query = jump.trim().toLowerCase();
    if (!query) return [];
    return SECTIONS.filter((section) => `${section.label} ${section.keywords}`.toLowerCase().includes(query));
  }, [jump]);

  function go(id) {
    setTab(id);
    setJump("");
    window.scrollTo({ top: 0 });
  }

  if (state === "loading") return <main className="adm"><p>Loading...</p></main>;
  if (state === "login") return (
    <main className="adm narrow">
      <BrandLogo variant="full" className="admin-logo" alt="" />
      <h1>VNESS admin</h1>
      <p className="hint">Sign in with the verified email assigned to the store administrator.</p>
      <a className="btn" href="/account?next=%2Fadmin">Sign in</a>
      <a className="account-muted" href="/">Back to the store</a>
    </main>
  );

  const { products, site } = d;
  const counts = { orders: orders.length, products: products.length };

  return (
    <main className="adm">
      <BackButton fallback="/" label="Back to store" />
      <div className="ahead">
        <div className="abar">
          <h1><BrandLogo variant="emblem" className="admin-bar-logo" alt="" /> VNESS admin</h1>
          <span className="amsg" role="status">{msg}</span>
          {dirty && <span className="adirty">Unsaved changes</span>}
          <a href="/" target="_blank" rel="noreferrer">View store</a>
          <a href="/account">Account</a>
          <button className="btn" disabled={busy || !d.storageAvailable} onClick={save}>{busy ? "Saving..." : "Save changes"}</button>
          <button className="btn" disabled={busy || restoringMedia || dirty || !d.storageAvailable} onClick={restoreMedia}>{restoringMedia ? "Restoring media..." : "Restore product images & videos"}</button>
        </div>
        <div className="anav">
          <form className="ajump" onSubmit={(event) => { event.preventDefault(); if (matches[0]) go(matches[0].id); }}>
            <input type="search" value={jump} onChange={(event) => setJump(event.target.value)} placeholder="Search admin: orders, products, discount..." aria-label="Search admin sections" />
          </form>
          {jump.trim() && (
            <div className="ajump-results" role="status">
              {matches.length
                ? matches.map((section) => <button key={section.id} type="button" onClick={() => go(section.id)}>{section.label}</button>)
                : <span>No section matches that search.</span>}
            </div>
          )}
          <div className="atabs" role="tablist" aria-label="Admin sections">
            {SECTIONS.map((section) => (
              <button key={section.id} type="button" role="tab" aria-selected={tab === section.id} className={tab === section.id ? "on" : ""} onClick={() => go(section.id)}>
                {section.label}{counts[section.id] != null && <span className="count">({counts[section.id]})</span>}
              </button>
            ))}
          </div>
        </div>
      </div>
      {!d.storageAvailable && <p className="storage-warning" role="alert">Store database is not responding in this environment. Your edits cannot be saved yet. Check the connected Neon database, then reload this page.</p>}

      {tab === "orders" && <OrdersPanel orders={orders} error={orderError} onFulfillment={setFulfillment} />}
      {tab === "products" && <ProductsPanel products={products} categories={site.categories} site={site} onChange={upP} onDelete={deleteProduct} onAdd={addProduct} onAppendMedia={appendMedia} onRemoveMedia={removeMedia} onMakeCover={makeCover} />}
      {tab === "notices" && <NoticePanel site={site} onSiteChange={upS} />}
      {tab === "delivery" && <DeliveryPanel site={site} onSiteChange={upS} />}
      {tab === "about" && <AboutPanel site={site} onSiteChange={upS} />}
      {tab === "categories" && <CategoriesPanel site={site} onSiteChange={upS} />}
      {tab === "codes" && <DiscountCodesPanel codes={codes} onCodeChange={upC} onAddCode={() => { setDirty(true); setCodes((current) => [...current, { code: "", type: "percent", value: 10, expires: "" }]); }} onRemoveCode={(index) => { setDirty(true); setCodes((current) => current.filter((_, key) => key !== index)); }} />}
    </main>
  );
}
