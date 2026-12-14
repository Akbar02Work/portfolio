import type { Config } from "tailwindcss";
import tailwindcssAnimate from "tailwindcss-animate";

export default {
  darkMode: ["class"],
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    fontFamily: {
      sans: ["Geist", "ui-sans-serif", "system-ui", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "Roboto", "Helvetica Neue", "Arial", "Noto Sans", "sans-serif"],
      mono: ["Geist Mono", "ui-monospace", "SFMono-Regular", "SF Mono", "Menlo", "Monaco", "Consolas", "Liberation Mono", "Courier New", "monospace"],
    },
    extend: {
      fontSize: {
        "display-hero": ["clamp(4rem, 8vw, 8rem)", { lineHeight: "0.95", letterSpacing: "-0.045em", fontWeight: "900" }],
        "display-role": ["clamp(1.75rem, 2.6vw, 2.75rem)", { lineHeight: "1.15", letterSpacing: "-0.025em", fontWeight: "500" }],
        "heading-1": ["clamp(2.25rem, 4vw + 0.75rem, 3.75rem)", { lineHeight: "1.1", letterSpacing: "-0.025em", fontWeight: "900" }],
        "heading-2": ["clamp(1.5rem, 2vw + 0.75rem, 2.25rem)", { lineHeight: "1.2", letterSpacing: "-0.02em", fontWeight: "700" }],
        "heading-3": ["1.25rem", { lineHeight: "1.3", letterSpacing: "-0.01em", fontWeight: "600" }],
        "body-lg": ["clamp(1rem, 0.5vw + 0.875rem, 1.25rem)", { lineHeight: "1.7", letterSpacing: "0em", fontWeight: "400" }],
        "body-base": ["clamp(0.875rem, 0.3vw + 0.8rem, 1rem)", { lineHeight: "1.7", letterSpacing: "0em", fontWeight: "400" }],
        "body-sm": ["0.875rem", { lineHeight: "1.6", letterSpacing: "0em", fontWeight: "400" }],
        caption: ["0.75rem", { lineHeight: "1.5", letterSpacing: "0.06em", fontWeight: "500" }],
        button: ["0.875rem", { lineHeight: "1", letterSpacing: "0em", fontWeight: "500" }],
      },
      colors: {
        border: "hsl(var(--border))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        volt: { DEFAULT: "hsl(var(--volt))", ink: "hsl(var(--volt-ink))" },
      },
      borderRadius: { lg: "var(--radius)", md: "calc(var(--radius) - 2px)" },
      boxShadow: { sm: "var(--shadow-sm)", lg: "var(--shadow-lg)" },
    },
  },
  plugins: [tailwindcssAnimate],
} satisfies Config;
