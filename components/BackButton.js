"use client";
import { useRouter } from "next/navigation";

export default function BackButton({ fallback = "/", label = "Back" }) {
  const router = useRouter();
  return <button type="button" className="site-back" onClick={() => {
    if (window.history.length > 1) router.back();
    else router.push(fallback);
  }} aria-label={label}>← {label}</button>;
}
