import type { Config } from "tailwindcss";

// Every colour and shadow maps to a CSS variable from src/index.css,
// so one set of utility classes serves both light and dark themes.
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        base: "var(--base)",
        well: "var(--well)",
        ink: "var(--ink)",
        ink2: "var(--ink-2)",
        ink3: "var(--ink-3)",
        accent: "var(--accent)",
        "accent-soft": "var(--accent-soft)",
        edge: "var(--edge)",
        danger: "var(--danger)",
        success: "var(--success)",
      },
      fontFamily: {
        display: [
          '"Big Shoulders Display"',
          '"Arial Narrow"',
          "Impact",
          "sans-serif",
        ],
        body: [
          "Figtree",
          "system-ui",
          "-apple-system",
          '"Segoe UI"',
          "sans-serif",
        ],
        mono: ['"IBM Plex Mono"', "ui-monospace", "Menlo", "monospace"],
      },
      boxShadow: {
        nm: "var(--nm-out)",
        "nm-sm": "var(--nm-out-sm)",
        "nm-lg": "var(--nm-out-lg)",
        "nm-in": "var(--nm-in)",
        "nm-in-sm": "var(--nm-in-sm)",
        primary: "var(--primary-shadow)",
      },
    },
  },
  plugins: [],
} satisfies Config;
