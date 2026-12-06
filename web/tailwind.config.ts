import type { Config } from "tailwindcss";

const color = (token: string) => `rgb(var(--${token}) / <alpha-value>)`;

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        paper: color("canvas"),
        surface: color("surface"),
        recess: color("recess"),
        line: { DEFAULT: color("line"), strong: color("line-strong") },
        ink: color("ink"),
        secondary: color("secondary"),
        muted: color("muted"),
        inverse: color("inverse"),
        blush: color("blush"),
        "brand-ink": color("brand-ink"),
        approved: { DEFAULT: color("approved"), tint: color("approved-tint") },
        danger: { DEFAULT: color("danger"), tint: color("danger-tint") },
        "on-danger": color("on-danger"),
        warning: { DEFAULT: color("warning"), tint: color("warning-tint") },
      },
      borderRadius: { panel: "20px" },
      fontSize: {
        display: ["2.75rem", "3.25rem"],
        "page-title": ["2rem", "2.5rem"],
        "panel-title": ["1.5rem", "2rem"],
        "card-title": ["1.25rem", "1.75rem"],
        amount: ["1.75rem", "2rem"],
      },
      fontWeight: { bold: "600" },
      fontFamily: {
        display: ["FiraGO", "system-ui", "sans-serif"],
        sans: ["FiraGO", "system-ui", "sans-serif"],
        mono: ["IBM Plex Mono", "monospace"],
      },
      transitionDuration: {
        DEFAULT: "var(--duration-fast)",
        state: "var(--duration-base)",
      },
      transitionTimingFunction: {
        DEFAULT: "var(--ease-out)",
      },
    },
  },
  plugins: [],
};

export default config;
