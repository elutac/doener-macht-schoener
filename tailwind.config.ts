import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        doener: {
          bg: "#0f0e0c",
          card: "#1a1815",
          border: "#2b2822",
          gold: "#e8a13a",
          cream: "#f5ead6",
          meat: "#b5471f",
          veggie: "#5fae4a",
        },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
