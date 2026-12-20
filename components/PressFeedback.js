"use client";

import { useEffect } from "react";

const PRESSABLE = "button, .btn, .cartbtn, .wa-float, [role='button']";

export default function PressFeedback() {
  useEffect(() => {
    const press = (event) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      const target = event.target instanceof Element ? event.target.closest(PRESSABLE) : null;
      if (!target || target.disabled) return;
      target.classList.add("is-pressing");
    };
    const release = () => {
      document.querySelectorAll(".is-pressing").forEach((el) => el.classList.remove("is-pressing"));
    };
    document.addEventListener("pointerdown", press, true);
    document.addEventListener("pointerup", release, true);
    document.addEventListener("pointercancel", release, true);
    window.addEventListener("blur", release);
    return () => {
      document.removeEventListener("pointerdown", press, true);
      document.removeEventListener("pointerup", release, true);
      document.removeEventListener("pointercancel", release, true);
      window.removeEventListener("blur", release);
    };
  }, []);

  return null;
}
