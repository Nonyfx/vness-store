"use client";
import { useMemo, useState } from "react";
import { naira } from "../../lib/format";
import { normalizeMedia } from "../../lib/media";

const PAGE_SIZE = 25;
const VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"];
const MAX_VIDEO_BYTES = 100 * 1024 * 1024;

async function uploadToR2(file, endpoint, onProgress) {
  const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ filename: file.name, contentType: file.type, size: file.size }) });
  const result = await response.json();
  if (!response.ok || !result.uploadUrl || !result.url) throw new Error(result.error || "Could not prepare the R2 upload.");
  await new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", result.uploadUrl);
    xhr.setRequestHeader("Content-Type", file.type);
    xhr.upload.onprogress = (event) => { if (event.lengthComputable && onProgress) onProgress(Math.round(event.loaded / event.total * 100)); };
    xhr.onload = () => xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`Cloudflare R2 upload failed (HTTP ${xhr.status}). Check bucket CORS and public access settings.`));
    xhr.onerror = () => reject(new Error("Could not reach Cloudflare R2. Check the bucket CORS policy and try again."));
    xhr.send(file);
  });
  return result.url;
}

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


function ProductPricingFields({ product, index, onChange }) {
  const variants = product.variants || [];
  const addons = product.addons || [];
  const bundleItems = product.bundleItems || [];
  const updateVariant = (groupIndex, patch) => onChange(index, { variants: variants.map((group, i) => i === groupIndex ? { ...group, ...patch } : group) });
  const updateVariantOption = (groupIndex, optionIndex, patch) => onChange(index, { variants: variants.map((group, i) => i === groupIndex ? { ...group, options: group.options.map((option, j) => j === optionIndex ? { ...option, ...patch } : option) } : group) });
  const updateAddon = (addonIndex, patch) => onChange(index, { addons: addons.map((addon, i) => i === addonIndex ? { ...addon, ...patch } : addon) });
  const updateBundle = (itemIndex, patch) => onChange(index, { bundleItems: bundleItems.map((item, i) => i === itemIndex ? { ...item, ...patch } : item) });
  return <div className="product-pricing-editor">
    <div className="pf-desc">
      <span>Bundle contents (included in the main price)</span>
      <p className="hint">Add each item included in this set and its individual value. Customers see every item checked by default. Unticking an item subtracts its value from the bundle price.</p>
      {bundleItems.map((item, itemIndex) => <div className="admin-filters" key={item.id || itemIndex}>
        <label>Included item<input value={item.name} placeholder="e.g. Pendant" onChange={event => updateBundle(itemIndex, { name: event.target.value })} /></label>
        <label>Value included in bundle (₦)<input type="number" min="0" value={item.price} onChange={event => updateBundle(itemIndex, { price: Math.max(0, Math.round(Number(event.target.value) || 0)) })} /></label>
        <button type="button" className="del" onClick={() => onChange(index, { bundleItems: bundleItems.filter((_, i) => i !== itemIndex) })}>Remove item</button>
      </div>)}
      <button type="button" className="ghost" onClick={() => onChange(index, { bundleItems: [...bundleItems, { id: "bundle-" + Date.now() + "-" + bundleItems.length, name: "", price: 0 }] })}>+ Add included item</button>
    </div>
    <div className="pf-desc">
      <span>Product variants (optional)</span>
      {variants.map((group, groupIndex) => <div key={groupIndex}>
        <label>Option group<input value={group.name} placeholder="e.g. Colour" onChange={event => updateVariant(groupIndex, { name: event.target.value })} /></label>
        {(group.options || []).map((option, optionIndex) => <div className="admin-filters" key={optionIndex}>
          <label>Choice<input value={option.label} placeholder="e.g. Gold" onChange={event => updateVariantOption(groupIndex, optionIndex, { label: event.target.value })} /></label>
          <label>Extra charge (₦)<input type="number" min="0" value={option.price || 0} onChange={event => updateVariantOption(groupIndex, optionIndex, { price: Math.max(0, Math.round(Number(event.target.value) || 0)) })} /></label>
          <button type="button" className="del" onClick={() => updateVariant(groupIndex, { options: group.options.filter((_, i) => i !== optionIndex) })}>Remove choice</button>
        </div>)}
        <button type="button" className="ghost" onClick={() => updateVariant(groupIndex, { options: [...(group.options || []), { label: "", price: 0 }] })}>+ Add choice</button>
        <button type="button" className="ghost" onClick={() => onChange(index, { variants: variants.filter((_, i) => i !== groupIndex) })}>Remove option group</button>
      </div>)}
      <button type="button" className="ghost" onClick={() => onChange(index, { variants: [...variants, { name: "", options: [{ label: "", price: 0 }] }] })}>+ Add option group</button>
    </div>
    <div className="pf-desc">
      <span>Optional extras (not included in the product price)</span><p className="hint">These are separate add-ons customers may choose on the product page or in the cart at checkout. They are NOT selected by default and are added to the total only when a customer ticks them. Do not include their prices in the main product price.</p>
      {addons.map((addon, addonIndex) => <div className="admin-filters" key={addon.id || addonIndex}>
        <label>Extra name<input value={addon.name} placeholder="e.g. Gift box" onChange={event => updateAddon(addonIndex, { name: event.target.value })} /></label>
        <label>Extra price (₦)<input type="number" min="0" value={addon.price} onChange={event => updateAddon(addonIndex, { price: Math.max(0, Math.round(Number(event.target.value) || 0)) })} /></label>
        <button type="button" className="del" onClick={() => onChange(index, { addons: addons.filter((_, i) => i !== addonIndex) })}>Remove extra</button>
      </div>)}
      <button type="button" className="ghost" onClick={() => onChange(index, { addons: [...addons, { id: "addon-" + Date.now() + "-" + addons.length, name: "", price: 0 }] })}>+ Add optional extra</button>
    </div>
  </div>;
}

export default function ProductsPanel({ products, categories, site, onChange, onDelete, onAdd, onAppendMedia, onRemoveMedia, onMakeCover }) {
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [page, setPage] = useState(0);
  const [uploadMsg, setUploadMsg] = useState("");
  const [restoringMedia, setRestoringMedia] = useState(false);

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    return products.map((product, index) => ({ product, index })).filter(({ product }) =>
      (categoryFilter === "All" || (product.categories || [product.category]).includes(categoryFilter)) &&
      (!query || `${product.name} ${(product.categories || [product.category]).join(" ")} ${product.id}`.toLowerCase().includes(query))
    );
  }, [products, search, categoryFilter]);
  const pageCount = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const pageProducts = visible.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  async function restoreExistingMedia() {
    if (restoringMedia) return;
    setRestoringMedia(true);
    let restored = 0;
    try {
      for (let attempt = 0; attempt < 500; attempt += 1) {
        setUploadMsg(restored ? `Restoring old product photos and videos... ${restored} files moved` : "Checking old product media...");
        const response = await fetch("/api/admin/migrate-media", { method: "POST" });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Media restoration failed.");
        if (result.migrated) restored += 1;
        if (result.done) {
          setUploadMsg(`Finished. ${restored} old media files moved to Cloudflare R2. Reloading products...`);
          window.location.reload();
          return;
        }
      }
      throw new Error("The restoration stopped after 500 files. Press Restore again to continue.");
    } catch (error) {
      setUploadMsg(error.message || "Could not restore the old product media.");
    } finally {
      setRestoringMedia(false);
    }
  }

  async function uploadImages(index, files) {
    setUploadMsg("Uploading photos...");
    for (const file of Array.from(files)) {
      try {
        const blob = await shrink(file);
        const url = await uploadToR2(blob, "/api/admin/upload", (percent) => setUploadMsg(`Uploading photos... ${percent}%`));
        onAppendMedia(index, "image", url);
      } catch (error) { return setUploadMsg(error.message || "Upload failed."); }
    }
    setUploadMsg("Photos added. Press Save changes to publish.");
  }

  async function uploadVideo(index, file) {
    if (!file) return;
    if (!VIDEO_TYPES.includes(file.type)) return setUploadMsg("Choose an MP4, WebM or MOV video.");
    if (file.size > MAX_VIDEO_BYTES) return setUploadMsg("Video is too large. Keep it under 100 MB.");
    setUploadMsg(`Uploading ${file.name}... 0%`);
    try {
      const url = await uploadToR2(file, "/api/admin/upload/video", (percent) => setUploadMsg(`Uploading ${file.name}... ${percent}%`));
      onAppendMedia(index, "video", url);
      setUploadMsg("Video added. Press Save changes to publish.");
    } catch (error) {
      setUploadMsg(error?.message || "Video upload failed. Try again.");
    }
  }

  return (
    <section>
      <h2>Products <span className="hint">({products.length})</span></h2>
      <button type="button" className="ghost" disabled={restoringMedia} onClick={restoreExistingMedia}>{restoringMedia ? "Restoring old product media..." : "Restore existing product photos and videos"}</button>
      <p className="hint">This moves your older Vercel Blob product media into Cloudflare R2 and updates the existing products. It does not delete products or change their prices.</p>
      <div className="admin-filters">
        <label>Search products<input type="search" value={search} onChange={(event) => { setSearch(event.target.value); setPage(0); }} placeholder="Name, category or product ID" /></label>
        <label>Category<select value={categoryFilter} onChange={(event) => { setCategoryFilter(event.target.value); setPage(0); }}><option>All</option>{categories.map((category) => <option key={category}>{category}</option>)}</select></label>
      </div>
      {uploadMsg && <p className="hint" role="status">{uploadMsg}</p>}
      <p className="hint">Showing {pageProducts.length ? safePage * PAGE_SIZE + 1 : 0}–{Math.min((safePage + 1) * PAGE_SIZE, visible.length)} of {visible.length}</p>
      {pageProducts.map(({ product: p, index: i }) => (
        <div className="prow" key={p.id}>
          <div className="pimgs">
            {normalizeMedia(p).map((item, key) => (
              item.type === "image" ? (
                <div className="thumb" key={item.type + item.url}>
                  <img src={item.url} alt={`${p.name} product view ${key + 1}`} onError={(event) => event.currentTarget.parentElement.classList.add("thumb-error")} />
                  {key > 0 && <button type="button" className="thumb-cover" title="Make cover" aria-label={`Make photo ${key + 1} the cover`} onClick={() => onMakeCover(i, key)}>Cover</button>}
                  <button title="Remove photo" aria-label={`Remove photo ${key + 1}`} onClick={() => onRemoveMedia(i, key)}>×</button>
                </div>
              ) : (
                <div className="thumb thumb-video" key={item.type + item.url}>
                  <video src={item.url} muted playsInline preload="metadata" aria-label={`${p.name} video ${key + 1}`} />
                  {key > 0 && <button type="button" className="thumb-cover" title="Make cover" aria-label={`Make video ${key + 1} the cover`} onClick={() => onMakeCover(i, key)}>Cover</button>}
                  <button title="Remove video" aria-label={`Remove video ${key + 1}`} onClick={() => onRemoveMedia(i, key)}>×</button>
                </div>
              )
            ))}
            <label className="addph">+ Photo<input aria-label="Add product photos" type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(event) => { uploadImages(i, event.target.files); event.target.value = ""; }} /></label>
            <label className="addph video">+ Video<input aria-label="Add product video" type="file" accept="video/mp4,video/webm,video/quicktime" hidden onChange={(event) => { uploadVideo(i, event.target.files?.[0]); event.target.value = ""; }} /></label>
          </div>
          <div className="pf">
            <input aria-label="Product name" value={p.name} placeholder="Product name" onChange={(event) => onChange(i, { name: event.target.value })} />
            <label className="pf-desc">
              <span>Product description (optional)</span>
              <textarea aria-label={`Description for ${p.name || "this product"}`} value={p.description || ""} maxLength={2000} rows="2" placeholder="Shown on the product card and in the photo viewer. Leave empty to hide it on the store." onChange={(event) => onChange(i, { description: event.target.value })} />
            </label>
            <fieldset className="product-category-picker"><legend>Show this product in categories</legend>{categories.map((category) => { const selected = (p.categories || [p.category]).includes(category); return <label key={category}><input type="checkbox" checked={selected} onChange={(event) => { const next = event.target.checked ? [...new Set([...(p.categories || [p.category]).filter(Boolean), category])] : (p.categories || [p.category]).filter((value) => value !== category); onChange(i, { categories: next, category: next[0] || p.category }); }} />{category}</label>; })}<small>Select more than one category when a product belongs in multiple collections.</small></fieldset>
            <input aria-label="Price in naira" type="number" min="0" value={p.price} placeholder="Price in ₦" onChange={(event) => onChange(i, { price: Number(event.target.value) })} />
            <label className="chk"><input type="checkbox" checked={p.paymentOnDelivery !== false} onChange={(event) => onChange(i, { paymentOnDelivery: event.target.checked })} /> Allow Pay on Delivery for this product</label>
            <input aria-label="Pay-on-delivery commitment fee override" type="number" min="0" value={p.commitmentFee ?? ""} placeholder={`POD fee override (default ${naira(site.commitmentFee)})`} onChange={(event) => onChange(i, { commitmentFee: event.target.value === "" ? null : Number(event.target.value) })} />
            <label className="chk"><input type="checkbox" checked={!!p.freeShipping} onChange={(event) => onChange(i, { freeShipping: event.target.checked })} /> Free shipping for this product</label>
            <ProductPricingFields product={p} index={i} onChange={onChange} />
            <label className="chk"><input type="checkbox" checked={!!p.soldOut} onChange={(event) => onChange(i, { soldOut: event.target.checked })} /> Sold out</label>
            <button className="del" onClick={() => confirm(`Delete ${p.name}?`) && onDelete(i)}>Delete</button>
          </div>
        </div>
      ))}
      <div className="pagination"><button className="ghost" disabled={safePage === 0} onClick={() => setPage(Math.max(0, safePage - 1))}>Previous</button><span>Page {safePage + 1} of {pageCount}</span><button className="ghost" disabled={safePage + 1 >= pageCount} onClick={() => setPage(Math.min(pageCount - 1, safePage + 1))}>Next</button></div>
      <button className="ghost" onClick={onAdd}>+ Add product</button>
      <p className="hint">Photos and videos appear in the order you add them. The first item is the cover — a video cover plays automatically as customers scroll. Customers can tap View to open the full gallery.</p>
    </section>
  );
}
