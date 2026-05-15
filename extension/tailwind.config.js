/** @type {import('tailwindcss').Config} */
export default {
  content: ["*.html", "./src/**/*.{ts,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        bg: "rgb(var(--bg) / <alpha-value>)",
        "bg-subtle": "rgb(var(--bg-subtle) / <alpha-value>)",
        "bg-muted": "rgb(var(--bg-muted) / <alpha-value>)",
        border: "rgb(var(--border) / <alpha-value>)",
        "border-subtle": "rgb(var(--border-subtle) / <alpha-value>)",
        tx: "rgb(var(--text) / <alpha-value>)",
        "tx-muted": "rgb(var(--text-muted) / <alpha-value>)",
        "tx-faint": "rgb(var(--text-faint) / <alpha-value>)",
        accent: "rgb(var(--accent) / <alpha-value>)",
        "accent-fg": "rgb(var(--accent-fg) / <alpha-value>)",
        "accent-subtle": "rgb(var(--accent-subtle) / <alpha-value>)",
      },
      animation: {
        "slide-in": "slide-in 0.18s ease-out forwards",
      },
    },
  },
  plugins: [],
};
