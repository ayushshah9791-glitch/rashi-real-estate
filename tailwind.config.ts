import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "#F5F1EA",
        foreground: "#1A1917",
        obsidian: {
          DEFAULT: "#0F0E0C",
          950: "#090807",
          900: "#0F0E0C",
          800: "#171614",
          700: "#23211E",
          600: "#2F2C28",
        },
        travertine: {
          DEFAULT: "#F5F1EA",
          50: "#FAF8F4",
          100: "#F5F1EA",
          200: "#EAE3D5",
          300: "#DBD1BF",
        },
        bronze: {
          50: "#FAF6ED",
          100: "#F2E7CF",
          200: "#E4CD9E",
          300: "#D6B77A",
          400: "#C7A25D",
          500: "#B89352",
          600: "#96733A",
          700: "#725529",
        },
        ink: {
          DEFAULT: "#1A1917",
          muted: "#5C5852",
          soft: "#7A756D",
        },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        serif: ["var(--font-serif)", "Georgia", "serif"],
        jost: ["var(--font-jost)", "var(--font-sans)", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      opacity: {
        "8": "0.08",
        "12": "0.12",
        "14": "0.14",
        "18": "0.18",
        "22": "0.22",
        "72": "0.72",
        "78": "0.78",
        "82": "0.82",
        "88": "0.88",
        "92": "0.92",
        "94": "0.94",
        "96": "0.96",
      },
      boxShadow: {
        editorial: "0 18px 42px -18px rgba(15, 14, 12, 0.14)",
        obsidian: "0 24px 60px -16px rgba(0, 0, 0, 0.65)",
      },
    },
  },
  plugins: [],
};

export default config;
