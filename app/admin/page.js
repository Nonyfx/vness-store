"use client";
import { useEffect, useMemo, useState } from "react";

async function shrink(file) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1400 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Your browser could not prepare this image. Try another photo.");
  context.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Your browser could not prepare this image. Try another photo.")), "image/jpeg", 0.85));
}

const naira = (amount) => `₦${Number(amount || 0).toLocaleString("en-NG")}`;
const PAGE_SIZE = 25;

export default function Admin() {
  const [state, setState] = useState("loading");
  const [d, setD] = useState(null);
  const [codes, setCodes] = useState([]);
  const [orders, setOrders] = useState([]);
  const [orderError, setOrderError] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [productPage, setProductPage] = useState(0);

  async function load() {
    const response = await fetch("/api/admin/data");
    if (response.status === 401) return setState("login");
    const data = await response.json();
    const site = { categories: ["Necklaces", "Rings", "Watches", "Clothing"], commitmentFee: 5000, freeDeliveryEnabled: true, ...data.site };
    setD({ products: data.products, site, storageAvailable: data.storageAvailable !== false });
    setCodes(Object.entries(site.codes || {}).map(([code, value]) => ({ code, ...value })));
    const ordersResponse = await fetch("/api/admin/orders");
    const ordersData = await ordersResponse.json();
    if (ordersResponse.ok) { setOrders(ordersData.orders || []); setOrderError(""); }
    else setOrderError(ordersData.error || "Could not load orders.");
    setState("ready");
  }
  useEffect(() => { load(); }, []);

  const upP = (index, patch) => setD((current) => ({ ...current, products: current.products.map((product, key) => key === index ? { ...product, ...patch } : product) }));
  const upS = (patch) => setD((current) => ({ ...current, site: { ...current.site, ...patch } }));
  const upC = (index, patch) => setCodes((current) => current.map((code, key) => key === index ? { ...code, ...patch } : code));

  async function upload(index, files) {
    setMsg("Uploading photos...");
    for (const file of Array.from(files)) {
      try {
        const blob = await shrink(file);
        const response = await fetch("/api/admin/upload?filename=" + encodeURIComponent(file.name.replace(/\.[^.]+$/, "") + ".jpg"), { method: "POST", headers: { "Content-Type": blob.type }, body: blob });
        const result = await response.json();
        if (!response.ok || !result.url) throw new Error(result.error || "Image upload failed. Try again.");
        setD((current) => ({ ...current, products: current.products.map((product, key) => key === index ? { ...product, images: [...(product.images || []), result.url] } : product) }));
      } catch (error) { return setMsg(error.message || "Upload failed."); }
    }
    setMsg("Photos added. Press Save changes to publish.");
  }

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
      setMsg(response.ok ? "Saved. Your store is updated." : result.error || "Could not save.");
    } catch {
      setMsg("Save failed because the server could not be reached. Keep this page open and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function setFulfillment(order, status) {
    const response = await fetch("/api/admin/orders", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: order.id, status }) });
    const result = await response.json();
    if (!response.ok) return setMsg(result.error || "Could not update order.");
    setOrders((current) => current.map((item) => item.id === order.id ? result.order : item));
  }

  const categories = d?.site.categories || [];
  const visibleProducts = useMemo(() => {
    if (!d) return [];
    const query = search.trim().toLowerCase();
    return d.products.map((product, index) => ({ product, index })).filter(({ product }) =>
      (categoryFilter === "All" || product.category === categoryFilter) &&
      (!query || `${product.name} ${product.category} ${product.id}`.toLowerCase().includes(query))
    );
  }, [d, search, categoryFilter]);
  const pageCount = Math.max(1, Math.ceil(visibleProducts.length / PAGE_SIZE));
  const pageProducts = visibleProducts.slice(productPage * PAGE_SIZE, (productPage + 1) * PAGE_SIZE);

  if (state === "loading") return <main className="adm"><p>Loading...</p></main>;
  if (state === "login") return (
    <main className="adm narrow">
      <h1>VNESS admin</h1>
      <p className="hint">Sign in with the verified email assigned to the store administrator.</p>
      <a className="btn" href="/account?next=%2Fadmin">Sign in</a>
      <a className="account-muted" href="/">Back to the store</a>
    </main>
  );

  const { products, site } = d;
  return (
    <main className="adm">
      <div className="abar">
        <h1>VNESS admin</h1><span className="amsg" role="status">{msg}</span>
        <a href="/" target="_blank" rel="noreferrer">View store</a>
        <a href="/account">Account</a>
        <button className="btn" disabled={busy || !d.storageAvailable} onClick={save}>{busy ? "Saving..." : "Save changes"}</button>
      </div>
      {!d.storageAvailable && <p className="storage-warning" role="alert">Store database is not responding in this environment. Your edits cannot be saved yet. Check the connected Neon database, then reload this page.</p>}

      <h2>Orders <span className="hint">({orders.length})</span></h2>
      {orderError ? <p className="msg" role="status">{orderError}</p> : orders.length === 0 ? <p className="hint">No saved orders yet. New orders appear here after checkout.</p> : (
        <div className="orders">
          {orders.map((order) => (
            <article className="order" key={order.id}>
              <div className="order-head"><strong>{order.customer?.name || "Customer"} · {naira(order.total)}</strong><span>{order.status} · {order.fulfillmentStatus}</span></div>
              <p>{order.items?.map((item) => `${item.qty} × ${item.name}`).join(", ")}</p>
              <p>{order.customer?.phone} · {order.customer?.email}</p>
              <p>{order.customer?.address}</p>
              <p className="hint">{order.mode === "pod" ? `Pay on delivery · paid ${naira(order.amountPaid)} · balance ${naira(order.balanceDue)}` : `Online · ${naira(order.amountPaid)} paid`}{order.transfer ? " · Bank transfer" : ""} · {new Date(order.createdAt).toLocaleString()}</p>
              <label className="order-status">Fulfillment<select value={order.fulfillmentStatus || "confirmed"} onChange={(event) => setFulfillment(order, event.target.value)}><option value="confirmed">Confirmed</option><option value="processing">Processing</option><option value="shipped">Shipped</option><option value="delivered">Delivered</option><option value="cancelled">Cancelled</option></select></label>
            </article>
          ))}
        </div>
      )}

      <h2>Products <span className="hint">({products.length})</span></h2>
      <div className="admin-filters">
        <label>Search products<input value={search} onChange={(event) => { setSearch(event.target.value); setProductPage(0); }} placeholder="Name, category or product ID" /></label>
        <label>Category<select value={categoryFilter} onChange={(event) => { setCategoryFilter(event.target.value); setProductPage(0); }}><option>All</option>{categories.map((category) => <option key={category}>{category}</option>)}</select></label>
      </div>
      <p className="hint">Showing {pageProducts.length ? productPage * PAGE_SIZE + 1 : 0}–{Math.min((productPage + 1) * PAGE_SIZE, visibleProducts.length)} of {visibleProducts.length}</p>
      {pageProducts.map(({ product: p, index: i }) => (
        <div className="prow" key={p.id}>
          <div className="pimgs">
            {(p.images || []).map((url, key) => <div className="thumb" key={url}><img src={url} alt={`${p.name} product view ${key + 1}`} onError={(event) => event.currentTarget.parentElement.classList.add("thumb-error")} /><button title="Remove photo" aria-label={`Remove photo ${key + 1}`} onClick={() => upP(i, { images: p.images.filter((_, imageIndex) => imageIndex !== key) })}>×</button></div>)}
            <label className="addph">+ Photo<input aria-label="Add product photos" type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(event) => { upload(i, event.target.files); event.target.value = ""; }} /></label>
          </div>
          <div className="pf">
            <input aria-label="Product name" value={p.name} placeholder="Product name" onChange={(event) => upP(i, { name: event.target.value })} />
            <select aria-label="Product category" value={p.category} onChange={(event) => upP(i, { category: event.target.value })}>{categories.map((category) => <option key={category}>{category}</option>)}</select>
            <input aria-label="Price in naira" type="number" min="0" value={p.price} placeholder="Price in ₦" onChange={(event) => upP(i, { price: Number(event.target.value) })} />
            <input aria-label="Pay-on-delivery commitment fee override" type="number" min="0" value={p.commitmentFee ?? ""} placeholder={`POD fee override (default ${naira(site.commitmentFee)})`} onChange={(event) => upP(i, { commitmentFee: event.target.value === "" ? null : Number(event.target.value) })} />
            <label className="chk"><input type="checkbox" checked={!!p.soldOut} onChange={(event) => upP(i, { soldOut: event.target.checked })} /> Sold out</label>
            <button className="del" onClick={() => confirm(`Delete ${p.name}?`) && setD((current) => ({ ...current, products: current.products.filter((_, key) => key !== i) }))}>Delete</button>
          </div>
        </div>
      ))}
      <div className="pagination"><button className="ghost" disabled={productPage === 0} onClick={() => setProductPage((page) => Math.max(0, page - 1))}>Previous</button><span>Page {productPage + 1} of {pageCount}</span><button className="ghost" disabled={productPage + 1 >= pageCount} onClick={() => setProductPage((page) => Math.min(pageCount - 1, page + 1))}>Next</button></div>
      <button className="ghost" onClick={() => { setD((current) => ({ ...current, products: [{ id: "p" + Date.now(), name: "", category: categories[0], price: 0, commitmentFee: null, images: [] }, ...current.products] })); setProductPage(0); }}>+ Add product</button>

      <h2>Notice board</h2>
      <p className="hint">One message per line. They slide across the top of the store.</p>
      <textarea rows="4" value={(site.notices || []).join("\n")} onChange={(event) => upS({ notices: event.target.value.split("\n") })} />

      <h2>Delivery and pay on delivery</h2>
      <div className="two">
        <label>Delivery fee (₦)<input type="number" min="0" value={site.deliveryFee} onChange={(event) => upS({ deliveryFee: Number(event.target.value) })} /></label>
        <label className="chk"><input type="checkbox" checked={site.freeDeliveryEnabled !== false} onChange={(event) => upS({ freeDeliveryEnabled: event.target.checked })} /> Enable free delivery threshold</label>
        <label>Free delivery from (₦)<input type="number" min="0" value={site.freeDeliveryFrom} onChange={(event) => upS({ freeDeliveryFrom: Number(event.target.value) })} /></label>
        <label>Default commitment fee (₦)<input type="number" min="0" value={site.commitmentFee} onChange={(event) => upS({ commitmentFee: Number(event.target.value) })} /></label>
        <label>WhatsApp contact number<input value={site.whatsapp || ""} onChange={(event) => upS({ whatsapp: event.target.value })} /></label>
      </div>
      <p className="hint">Set a product-specific commitment fee in its product row to override the default. The largest applicable fee in the cart is collected once per order. Paystack bank transfer needs a payment of at least ₦100.</p>

      <h2>Product categories</h2>
      <label>One category per line<textarea rows="4" value={categories.join("\n")} onChange={(event) => upS({ categories: event.target.value.split("\n") })} /></label>

      <h2>Discount codes</h2>
      {codes.map((code, index) => (
        <div className="crow" key={index}>
          <input aria-label="Discount code" placeholder="CODE" value={code.code} onChange={(event) => upC(index, { code: event.target.value.toUpperCase() })} />
          <select aria-label="Discount type" value={code.type} onChange={(event) => upC(index, { type: event.target.value })}><option value="percent">% off</option><option value="fixed">₦ off</option></select>
          <input aria-label="Discount value" type="number" min="0" value={code.value} onChange={(event) => upC(index, { value: Number(event.target.value) })} />
          <input aria-label="Discount expiry" type="date" value={code.expires || ""} onChange={(event) => upC(index, { expires: event.target.value })} />
          <button className="del" onClick={() => setCodes((current) => current.filter((_, key) => key !== index))}>Remove</button>
        </div>
      ))}
      <button className="ghost" onClick={() => setCodes((current) => [...current, { code: "", type: "percent", value: 10, expires: "" }])}>+ Add code</button>
      <p className="hint">The date is the last day the code works. Leave it empty for no expiry.</p>
    </main>
  );
}
