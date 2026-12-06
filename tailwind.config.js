/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          '"Inter Variable"',
          "Inter",
          '"Avenir Next"',
          '"Segoe UI"',
          "system-ui",
          "-apple-system",
          "sans-serif",
        ],
        mono: [
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "Monaco",
          "Consolas",
          "monospace",
        ],
      },
      fontSize: {
        "2xs": ["calc(var(--type-rem) * 0.6875)", { lineHeight: "0.875rem" }],
        message: ["calc(var(--type-rem) * 0.9375)", { lineHeight: "1.375rem" }],
        title: [
          "calc(var(--type-rem) * 1.875)",
          { lineHeight: "1.15", letterSpacing: "-0.025em" },
        ],
      },
      borderRadius: {
        sm: "calc(var(--radius) - 4px)",
        md: "calc(var(--radius) - 2px)",
        lg: "var(--radius)",
        xl: "0.75rem",
        "2xl": "1rem",
        card: "1.375rem",
        "3xl": "1.75rem",
      },
      spacing: {
        4.5: "1.125rem",
        11: "2.75rem", // 44px — alvo de toque mínimo
        13: "3.25rem", // 52px — altura de CTA principal
      },
      boxShadow: {
        xs: "var(--shadow-xs)",
        card: "var(--shadow-card)",
        welcome: "var(--shadow-welcome)",
        popover: "var(--shadow-popover)",
        fab: "var(--shadow-fab)",
      },
      colors: {
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        success: "var(--status-success)",
        warning: {
          DEFAULT: "var(--status-warning)",
          bg: "var(--status-warning-bg)",
        },
        welcome: "var(--welcome-accent)",
        "backup-ink": "var(--backup-ink)",
        avatar: {
          0: "var(--avatar-0)",
          1: "var(--avatar-1)",
          2: "var(--avatar-2)",
          3: "var(--avatar-3)",
          4: "var(--avatar-4)",
          5: "var(--avatar-5)",
          6: "var(--avatar-6)",
        },
      },
    },
  },
  plugins: [],
};
