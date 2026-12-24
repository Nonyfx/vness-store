"use client";

import { useEffect, useMemo, useState } from "react";
import BrandLogo from "./BrandLogo";
import { normalizeMedia } from "../lib/media";

const naira = (value) => "₦" + Number(value || 0).toLocaleString("en-NG");

export default function ProductDetail({ product }) {
  const media = normalizeMedia(product);
  const [index, setIndex] = useState(0);
  const [options, setOptions] = useState(() => Object.fromEntries((product.variants || []).map((group) => [group.name, group.options?.[0]?.label || ""])));
  const [addons, setAddons] = useState(() => (product.addons || []).map((addon) => addon.id));
  const [bundleItems, setBundleItems] = useState(() => (product.bundleItems || []).map((item) => item.id));
  const selectedTotal = useMemo(() => Math.max(0, Number(product.price || 0) - (product.bundleItems || []).filter((item) => !bundleItems.includes(item.id)).reduce((sum, item) => sum + Number(item.price || 0), 0)) + (product.variants || []).reduce((sum, group) => sum + (Number(group.options?.find((option) => option.label === options[group.name])?.price) || 0), 0) - (product.addons || []).filter((addon) => !addons.includes(addon.id)).reduce((sum, addon) => sum + Number(addon.price || 0), 0), [product, options, addons, bundleItems]);
  const current = media[index] || null;
  const unavailableAtZero = selectedTotal <= 0;
  useEffect(() => { const next = media[(index + 1) % media.length]; if (next?.type === "image") { const image = new Image(); image.src = next.url; } }, [index, media]);
  const move = (step) => setIndex((value) => (value + step + media.length) % media.length);
  const addToCart = () => { const query = new URLSearchParams({ add: product.id, options: JSON.stringify(options), addons: JSON.stringify(addons), bundleItems: JSON.stringify(bundleItems) }); window.location.href = `/?${query.toString()}`; };

  return (
    <main className="product-page">
      <header className="product-page-head">
        <a className="logo" href="/"><BrandLogo variant="emblem" className="logo-emblem" alt="" /><span>VNESS</span></a>
        <a href="/">← Back to collection</a>
      </header>
      <section className="product-detail">
        <div className="product-gallery" aria-label={`${product.name} product photos`}>
          {current ? current.type === "image" ? <img key={current.url} src={current.url} alt={product.name} /> : <video key={current.url} src={current.url} controls autoPlay muted playsInline preload="auto" aria-label={`${product.name} product video`} /> : <span className="initial">{product.name?.[0] || "V"}</span>}
          {media.length > 1 && <>
            <button type="button" className="product-gallery-nav prev" onClick={() => move(-1)} aria-label="Previous product photo">‹</button>
            <button type="button" className="product-gallery-nav next" onClick={() => move(1)} aria-label="Next product photo">›</button>
            <div className="product-gallery-dots" role="tablist" aria-label="Choose product photo">
              {media.map((item, i) => <button key={item.type + item.url} type="button" role="tab" aria-selected={i === index} aria-label={`Show photo ${i + 1}`} className={i === index ? "active" : ""} onClick={() => setIndex(i)} />)}
            </div>
          </>}
        </div>
        <div className="product-detail-copy">
          <p className="viewer-cat">{product.category}</p>
          <h1>{product.name}</h1>
          <p className="price">{naira(selectedTotal)}</p>
          {product.description && <p className="description">{product.description}</p>}
          {(product.bundleItems || []).length > 0 && <section className="product-addons"><h3>Included in this set</h3>{product.bundleItems.map((item) => <label key={item.id}><input type="checkbox" checked={bundleItems.includes(item.id)} onChange={(event) => setBundleItems((current) => event.target.checked ? [...current, item.id] : current.filter((id) => id !== item.id))}/><span>{item.name}</span><strong>{naira(item.price)}</strong></label>)}</section>}
          {(product.variants || []).map((group) => <label className="product-choice" key={group.name}><span>{group.name}</span><select value={options[group.name] || ""} onChange={(event) => setOptions((current) => ({ ...current, [group.name]: event.target.value }))}>{group.options.map((option) => <option key={option.label} value={option.label}>{option.label}{option.price ? " (+" + naira(option.price) + ")" : ""}</option>)}</select></label>)}
          {(product.addons || []).length > 0 && <section className="product-addons"><h3>Included items — untick to remove</h3>{product.addons.map((addon) => <label key={addon.id}><input type="checkbox" checked={addons.includes(addon.id)} onChange={(event) => setAddons((current) => event.target.checked ? [...current, addon.id] : current.filter((id) => id !== addon.id))}/><span>{addon.name}</span><strong>{naira(addon.price)}</strong></label>)}</section>}
          <p className="price">Your selection: {naira(selectedTotal)}</p>
          <div className="product-detail-actions">
            {product.soldOut ? <span className="viewer-sold">Currently sold out</span> : <button className="btn" type="button" disabled={unavailableAtZero} aria-disabled={unavailableAtZero} title={unavailableAtZero ? "Select at least one included item before adding to cart" : undefined} onClick={() => { if (!unavailableAtZero) addToCart(); }}>{unavailableAtZero ? "Select an item" : "Add to cart"}</button>}
            <a className="secondary" href="/">Continue shopping</a>
          </div>
        </div>
      </section>
    </main>
  );
}
