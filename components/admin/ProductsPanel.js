"use client";
import { useMemo, useState } from "react";
import { upload } from "@vercel/blob/client";
import { naira } from "../../lib/format";

const PAGE_SIZE = 25;
const VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"];
const MAX_VIDEO_BYTES = 100 * 1024 * 1024;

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

export default function ProductsPanel({ products, categories, site, onChange, onDelete, onAdd, onAppendMedia, onRemoveMedia }) {
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [page, setPage] = useState(0);
  const [uploadMsg, setUploadMsg] = useState("");

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    return products.map((product, index) => ({ product, index })).filter(({ product }) =>
      (categoryFilter === "All" || product.category === categoryFilter) &&
      (!query || `${product.name} ${product.category} ${product.id}`.toLowerCase().includes(query))
    );
  }, [products, search, categoryFilter]);
  const pageCount = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const pageProducts = visible.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  async function uploadImages(index, files) {
    setUploadMsg("Uploading photos...");
    for (const file of Array.from(files)) {
      try {
        const blob = await shrink(file);
        const response = await fetch("/api/admin/upload?filename=" + encodeURIComponent(file.name.replace(/\.[^.]+$/, "") + ".jpg"), { method: "POST", headers: { "Content-Type": blob.type }, body: blob });
        const result = await response.json();
        if (!response.ok || !result.url) throw new Error(result.error || "Image upload failed. Try again.");
        onAppendMedia(index, "images", result.url);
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
      const base = file.name.replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 60) || "video";
      const ext = (file.name.match(/\.[^.]+$/)?.[0] || ".mp4").toLowerCase();
      const blob = await upload(`products/${base}${ext}`, file, {
        access: "public",
        handleUploadUrl: "/api/admin/upload/video",
        onUploadProgress: (event) => setUploadMsg(`Uploading ${file.name}... ${Math.round(event.percentage)}%`),
      });
      onAppendMedia(index, "videos", blob.url);
      setUploadMsg("Video added. Press Save changes to publish.");
    } catch (error) {
      setUploadMsg(error?.message || "Video upload failed. Try again.");
    }
  }

  return (
    <section>
      <h2>Products <span className="hint">({products.length})</span></h2>
      <div className="admin-filters">
        <label>Search products<input type="search" value={search} onChange={(event) => { setSearch(event.target.value); setPage(0); }} placeholder="Name, category or product ID" /></label>
        <label>Category<select value={categoryFilter} onChange={(event) => { setCategoryFilter(event.target.value); setPage(0); }}><option>All</option>{categories.map((category) => <option key={category}>{category}</option>)}</select></label>
      </div>
      {uploadMsg && <p className="hint" role="status">{uploadMsg}</p>}
      <p className="hint">Showing {pageProducts.length ? safePage * PAGE_SIZE + 1 : 0}–{Math.min((safePage + 1) * PAGE_SIZE, visible.length)} of {visible.length}</p>
      {pageProducts.map(({ product: p, index: i }) => (
        <div className="prow" key={p.id}>
          <div className="pimgs">
            {(p.images || []).map((url, key) => <div className="thumb" key={url}><img src={url} alt={`${p.name} product view ${key + 1}`} onError={(event) => event.currentTarget.parentElement.classList.add("thumb-error")} /><button title="Remove photo" aria-label={`Remove photo ${key + 1}`} onClick={() => onRemoveMedia(i, "images", key)}>×</button></div>)}
            {(p.videos || []).map((url, key) => <div className="thumb thumb-video" key={url}><video src={url} muted playsInline preload="metadata" aria-label={`${p.name} video ${key + 1}`} /><button title="Remove video" aria-label={`Remove video ${key + 1}`} onClick={() => onRemoveMedia(i, "videos", key)}>×</button></div>)}
            <label className="addph">+ Photo<input aria-label="Add product photos" type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(event) => { uploadImages(i, event.target.files); event.target.value = ""; }} /></label>
            <label className="addph video">+ Video<input aria-label="Add product video" type="file" accept="video/mp4,video/webm,video/quicktime" hidden onChange={(event) => { uploadVideo(i, event.target.files?.[0]); event.target.value = ""; }} /></label>
          </div>
          <div className="pf">
            <input aria-label="Product name" value={p.name} placeholder="Product name" onChange={(event) => onChange(i, { name: event.target.value })} />
            <select aria-label="Product category" value={p.category} onChange={(event) => onChange(i, { category: event.target.value })}>{categories.map((category) => <option key={category}>{category}</option>)}</select>
            <input aria-label="Price in naira" type="number" min="0" value={p.price} placeholder="Price in ₦" onChange={(event) => onChange(i, { price: Number(event.target.value) })} />
            <input aria-label="Pay-on-delivery commitment fee override" type="number" min="0" value={p.commitmentFee ?? ""} placeholder={`POD fee override (default ${naira(site.commitmentFee)})`} onChange={(event) => onChange(i, { commitmentFee: event.target.value === "" ? null : Number(event.target.value) })} />
            <label className="chk"><input type="checkbox" checked={!!p.soldOut} onChange={(event) => onChange(i, { soldOut: event.target.checked })} /> Sold out</label>
            <button className="del" onClick={() => confirm(`Delete ${p.name}?`) && onDelete(i)}>Delete</button>
          </div>
        </div>
      ))}
      <div className="pagination"><button className="ghost" disabled={safePage === 0} onClick={() => setPage(Math.max(0, safePage - 1))}>Previous</button><span>Page {safePage + 1} of {pageCount}</span><button className="ghost" disabled={safePage + 1 >= pageCount} onClick={() => setPage(Math.min(pageCount - 1, safePage + 1))}>Next</button></div>
      <button className="ghost" onClick={onAdd}>+ Add product</button>
      <p className="hint">Photos and videos appear in the order shown. Customers can tap a product photo to see the next one, and play videos right on the product card.</p>
    </section>
  );
}
