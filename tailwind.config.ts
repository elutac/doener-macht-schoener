import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        night: "#110f0c",
        card: "#1a1713",
        raised: "#231f19",
        line: "#2f2a22",
        ink: "#f7eedc",
        gold: { DEFAULT: "#f2a93b", soft: "#f2a93b1f" },
        meat: { DEFAULT: "#e8693d", soft: "#e8693d1f" },
        veg: { DEFAULT: "#5cbf72", soft: "#5cbf721f" },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "var(--font-sans)", "system-ui", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 0 0 rgba(255,255,255,0.03) inset, 0 8px 24px -12px rgba(0,0,0,0.6)",
        glow: "0 0 0 1px rgba(242,169,59,0.35), 0 8px 30px -8px rgba(242,169,59,0.35)",
      },
      keyframes: {
        "fade-up": {
          from: { opacity: "0", transform: "translateY(6px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: { "fade-up": "fade-up .35s ease-out both" },
    },
  },
  plugins: [],
};

export default config;
