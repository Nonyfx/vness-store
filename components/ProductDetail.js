"use client";

import { useState } from "react";
import BrandLogo from "./BrandLogo";
import { normalizeMedia } from "../lib/media";

const naira = (value) => "₦" + Number(value || 0).toLocaleString("en-NG");

export default function ProductDetail({ product }) {
  const media = normalizeMedia(product);
  const [index, setIndex] = useState(0);
  const current = media[index] || null;
  const move = (step) => setIndex((value) => (value + step + media.length) % media.length);
  const cartUrl = `/?add=${encodeURIComponent(product.id)}`;

  return (
    <main className="product-page">
      <header className="product-page-head">
        <a className="logo" href="/"><BrandLogo variant="emblem" className="logo-emblem" alt="" /><span>VNESS</span></a>
        <a href="/">← Back to collection</a>
      </header>
      <section className="product-detail">
        <div className="product-gallery" aria-label={`${product.name} product photos`}>
          {current ? current.type === "image" ? <img key={current.url} src={current.url} alt={product.name} /> : <video key={current.url} src={current.url} controls playsInline preload="metadata" aria-label={`${product.name} product video`} /> : <span className="initial">{product.name?.[0] || "V"}</span>}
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
          <p className="price">{naira(product.price)}</p>
          {product.description && <p className="description">{product.description}</p>}
          <div className="product-detail-actions">
            {product.soldOut ? <span className="viewer-sold">Currently sold out</span> : <a className="btn" href={cartUrl}>Add to cart</a>}
            <a className="secondary" href="/">Continue shopping</a>
          </div>
        </div>
      </section>
    </main>
  );
}
