import type { Config } from "tailwindcss";
export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Açık / karanlık tema: renkler CSS değişkenlerinden gelir (globals.css)
        white: "rgb(var(--c-fg) / <alpha-value>)",
        navy: { 950: "rgb(var(--c-n950) / <alpha-value>)", 900: "rgb(var(--c-n900) / <alpha-value>)", 800: "rgb(var(--c-n800) / <alpha-value>)", 700: "rgb(var(--c-n700) / <alpha-value>)", 600: "rgb(var(--c-n600) / <alpha-value>)", 500: "rgb(var(--c-n500) / <alpha-value>)" },
        gold: { 100: "rgb(var(--c-g100) / <alpha-value>)", 200: "rgb(var(--c-g200) / <alpha-value>)", 300: "rgb(var(--c-g300) / <alpha-value>)", 400: "#e8c75a", 500: "#d4af37", 600: "#b8932a", 700: "#8f711f" },
        crimson: { 400: "#ef4a59", 500: "#dc1c2e", 600: "#b31523" },
        royal: { 400: "#4f8cff", 500: "#1f5fd6", 600: "#1747a3" },
      },
      fontFamily: {
        display: ["Oswald", "Arial Narrow", "sans-serif"],
        sans: ["Inter", "system-ui", "sans-serif"],
      },
      boxShadow: { gold: "0 0 0 1px rgba(212,175,55,.35), 0 10px 30px -10px rgba(212,175,55,.35)" },
    },
  },
  plugins: [],
} satisfies Config;
