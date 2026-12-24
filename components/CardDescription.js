"use client";
import { useEffect, useRef, useState } from "react";

export default function CardDescription({ text }) {
  const ref = useRef(null);
  const [expanded, setExpanded] = useState(false);
  const [clipped, setClipped] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node || expanded) return;
    const measure = () => setClipped(node.scrollHeight > node.clientHeight + 1);
    measure();
    let observer;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(measure);
      observer.observe(node);
    } else {
      window.addEventListener("resize", measure);
    }
    document.fonts?.ready.then(measure).catch(() => {});
    return () => {
      if (observer) observer.disconnect();
      else window.removeEventListener("resize", measure);
    };
  }, [text, expanded]);

  if (!text) return null;

  return (
    <div className="card-desc-wrap">
      <p ref={ref} className={"card-desc" + (expanded ? " open" : "")}>{text}</p>
      {(clipped || expanded) && (
        <button type="button" className="desc-toggle" aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}>
          {expanded ? "View less" : "View more"}
        </button>
      )}
    </div>
  );
}
