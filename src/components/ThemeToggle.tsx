"use client";
import { useEffect, useState } from "react";

export const THEME_COOKIE = "tl_tema";

/** Açık / karanlık tema düğmesi — seçim tarayıcıda 1 yıl hatırlanır */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const [light, setLight] = useState<boolean | null>(null);
  useEffect(() => setLight(document.documentElement.classList.contains("light")), []);
  const toggle = () => {
    const next = !document.documentElement.classList.contains("light");
    document.documentElement.classList.toggle("light", next);
    document.cookie = `${THEME_COOKIE}=${next ? "light" : "dark"}; path=/; max-age=31536000; samesite=lax`;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", next ? "#f0f3f9" : "#050c1f");
    setLight(next);
  };
  return (
    <button type="button" onClick={toggle} title={light ? "Karanlık temaya geç" : "Açık temaya geç"} aria-label={light ? "Karanlık temaya geç" : "Açık temaya geç"}
      className={`inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-base hover:bg-white/10 ${className}`}>
      {light === null ? "🌓" : light ? "🌙" : "☀️"}
    </button>
  );
}
