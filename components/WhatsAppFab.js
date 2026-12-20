"use client";
import { useEffect, useRef, useState } from "react";
import WhatsAppIcon from "./WhatsAppIcon";

export default function WhatsAppFab({ href }) {
  const [visible, setVisible] = useState(true);
  const timer = useRef(null);

  useEffect(() => {
    const onScroll = () => {
      setVisible(false);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setVisible(true), 350);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      clearTimeout(timer.current);
    };
  }, []);

  return (
    <a
      className={"wa-float" + (visible ? "" : " is-hidden")}
      href={href}
      target="_blank"
      rel="noreferrer"
      aria-label="Chat with VNESS on WhatsApp"
      aria-hidden={!visible}
      tabIndex={visible ? undefined : -1}
    >
      <WhatsAppIcon />
      <span className="wa-label">WhatsApp</span>
    </a>
  );
}
