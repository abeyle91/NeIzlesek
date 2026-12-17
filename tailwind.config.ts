import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        bg: "#0a0c12",
        surface: "#121620",
        surfaceHover: "#191f2d",
        borderSubtle: "#232a3b"
      }
    }
  },
  plugins: []
};
export default config;
