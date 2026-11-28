import type { Config } from "tailwindcss";
export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: { 950: "#050c1f", 900: "#0a1733", 800: "#102247", 700: "#17305f", 600: "#1f3f7a", 500: "#2a52a0" },
        gold: { 300: "#f3dc8b", 400: "#e8c75a", 500: "#d4af37", 600: "#b8932a", 700: "#8f711f" },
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
