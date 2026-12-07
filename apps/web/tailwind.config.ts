import type { Config } from "tailwindcss";

/**
 * SplitPay — "Minimal Ink" design tokens (from docs/splitpay-ui-export.html).
 * Light, calm fintech: #F7F7F7 canvas, ink #1A1A1A, action blue #0066FF,
 * status colors matching the badges in the export.
 */
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#1A1A1A",
        subtle: "#666666",
        canvas: "#F7F7F7",
        surface: "#FFFFFF",
        line: "#E5E5E5",
        action: "#0066FF",
        paid: { bg: "#ECFDF5", fg: "#059669" },
        waiting: { bg: "#FEF3C7", fg: "#B45309" },
        error: { bg: "#FEE2E2", fg: "#DC2626" },
      },
      fontFamily: {
        sans: ["Mona Sans", "Inter", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "monospace"],
      },
      borderRadius: { card: "8px" },
      boxShadow: {
        card: "0px 1px 3px rgba(0, 0, 0, 0.03), 0px 4px 12px rgba(0, 0, 0, 0.04)",
      },
    },
  },
  plugins: [],
};
export default config;
