import type { Config } from "tailwindcss";
import { withUt } from "uploadthing/tw";

export default withUt({
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/features/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      // Professional font stack with Inter
      fontFamily: {
        sans: ["var(--font-inter)", "Inter", "system-ui", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "Roboto", "Helvetica Neue", "Arial", "sans-serif"],
      },
      // EVEN LARGER font sizes for maximum readability
      fontSize: {
        xs: ["0.875rem", { lineHeight: "1.375rem" }],    // 14px (was 13px)
        sm: ["1rem", { lineHeight: "1.5rem" }],          // 16px (was 15px)
        base: ["1.125rem", { lineHeight: "1.75rem" }],   // 18px (was 17px)
        lg: ["1.25rem", { lineHeight: "1.875rem" }],     // 20px (was 19px)
        xl: ["1.5rem", { lineHeight: "2rem" }],          // 24px (was 22px)
        "2xl": ["1.875rem", { lineHeight: "2.25rem" }],  // 30px (was 26px)
        "3xl": ["2.25rem", { lineHeight: "2.625rem" }],  // 36px (was 32px)
        "4xl": ["3rem", { lineHeight: "3.25rem" }],      // 48px (was 40px)
        "5xl": ["3.75rem", { lineHeight: "1.1" }],       // 60px (was 52px)
        "6xl": ["4.5rem", { lineHeight: "1.1" }],        // 72px
      },
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
        surface: "var(--surface)",
        "surface-muted": "var(--surface-muted)",
        "border-subtle": "var(--border-subtle)",
        "border-strong": "var(--border-strong)",
        primary: "var(--primary)",
        "primary-soft": "var(--primary-soft)",
        "primary-foreground": "var(--primary-foreground)",
        muted: "var(--muted)",
        "muted-foreground": "var(--muted-foreground)",
        danger: "var(--danger)",
        warning: "var(--warning)",
        info: "var(--info)",
      },
      // Larger spacing for bigger layout
      spacing: {
        "18": "4.5rem",
        "22": "5.5rem",
        "26": "6.5rem",
        "30": "7.5rem",
      },
      borderRadius: {
        "4xl": "2rem",
      },
      keyframes: {
        shake: {
          '0%, 100%': { transform: 'translateX(0)' },
          '10%, 30%, 50%, 70%, 90%': { transform: 'translateX(-2px)' },
          '20%, 40%, 60%, 80%': { transform: 'translateX(2px)' },
        },
      },
      animation: {
        shake: 'shake 0.5s ease-in-out',
      },
    },
  },
  plugins: [],
} satisfies Config);