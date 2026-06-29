import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        ocean: {
          50: "#edfafa",
          100: "#d3f2f4",
          500: "#18aeba",
          700: "#0b6f78",
          900: "#093f49"
        },
        sand: "#f3dfbd",
        coral: "#ef6f61",
        cream: "#fffaf0"
      },
      borderRadius: {
        lg: "0.5rem",
        md: "0.375rem",
        sm: "0.25rem"
      },
      boxShadow: {
        soft: "0 18px 50px rgba(9, 63, 73, 0.12)"
      }
    }
  },
  plugins: []
};

export default config;
