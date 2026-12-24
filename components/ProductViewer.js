"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeftIcon, ChevronRightIcon, CloseIcon, PlayIcon } from "./MediaIcons";

const naira = (n) => "₦" + n.toLocaleString("en-NG");

export default function ProductViewer({ product, media, startIndex = 0, onClose, onAdd }) {
  const [index, setIndex] = useState(() => Math.min(Math.max(0, startIndex), Math.max(0, media.length - 1)));
  const dialogRef = useRef(null);
  const closeRef = useRef(null);
  const touchRef = useRef(null);
  const count = media.length;
  const current = media[index] || null;

  const go = useCallback((step) => {
    if (count < 2) return;
    setIndex((value) => (value + step + count) % count);
  }, [count]);

  useEffect(() => {
    const previous = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = overflow;
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, []);

  useEffect(() => {
    function onKeyDown(event) {
      if (event.key === "Escape") { event.preventDefault(); onClose(); return; }
      if (event.key === "ArrowRight") { event.preventDefault(); go(1); return; }
      if (event.key === "ArrowLeft") { event.preventDefault(); go(-1); return; }
      if (event.key !== "Tab") return;
      const nodes = dialogRef.current?.querySelectorAll('button:not(:disabled), video[controls], [href], [tabindex]:not([tabindex="-1"])');
      const list = nodes ? Array.from(nodes).filter((node) => node.offsetParent !== null) : [];
      if (!list.length) return;
      const first = list[0];
      const last = list[list.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [go, onClose]);

  function onTouchStart(event) {
    const touch = event.touches[0];
    touchRef.current = { x: touch.clientX, y: touch.clientY };
  }

  function onTouchEnd(event) {
    if (!touchRef.current) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - touchRef.current.x;
    const dy = touch.clientY - touchRef.current.y;
    touchRef.current = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1);
  }

  if (!current) return null;

  return (
    <div className="viewer" role="presentation" onClick={onClose}>
      <div className="viewer-panel" ref={dialogRef} role="dialog" aria-modal="true" aria-label={`${product.name} photos and videos`} onClick={(event) => event.stopPropagation()}>
        <header className="viewer-head">
          <div>
            <p className="viewer-cat">{product.category}</p>
            <h2>{product.name}</h2>
          </div>
          <div className="viewer-head-right">
            <span className="viewer-count" aria-live="polite">{index + 1} / {count}</span>
            <button ref={closeRef} type="button" className="viewer-close" onClick={onClose} aria-label="Close viewer"><CloseIcon /></button>
          </div>
        </header>
        <div className="viewer-stage" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
          {current.type === "image" ? (
            <img key={current.url} src={current.url} alt={`${product.name} — photo ${index + 1} of ${count}`} />
          ) : (
            <video key={current.url} src={current.url} controls autoPlay playsInline aria-label={`${product.name} video ${index + 1} of ${count}`} />
          )}
          {count > 1 && (
            <>
              <button type="button" className="viewer-nav prev" onClick={() => go(-1)} aria-label="Previous media"><ChevronLeftIcon /></button>
              <button type="button" className="viewer-nav next" onClick={() => go(1)} aria-label="Next media"><ChevronRightIcon /></button>
            </>
          )}
        </div>
        {product.description && <div className="viewer-desc">{product.description}</div>}
        {count > 1 && (
          <div className="viewer-thumbs" role="tablist" aria-label="Product media">
            {media.map((item, i) => (
              <button key={item.type + item.url} type="button" role="tab" aria-selected={i === index} aria-label={`${item.type === "video" ? "Video" : "Photo"} ${i + 1}`} className={i === index ? "on" : ""} onClick={() => setIndex(i)}>
                {item.type === "image" ? <img src={item.url} alt="" /> : <><video src={item.url} muted playsInline preload="metadata" /><span className="viewer-thumb-play"><PlayIcon /></span></>}
              </button>
            ))}
          </div>
        )}
        <footer className="viewer-foot">
          <div>
            <p className="viewer-price">{naira(product.price)}</p>
            {product.soldOut && <p className="viewer-sold">Sold out</p>}
          </div>
          {onAdd && <button type="button" className="btn" disabled={product.soldOut} onClick={onAdd}>{product.soldOut ? "Sold out" : "Add to cart"}</button>}
        </footer>
      </div>
    </div>
  );
}
