import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#eef4ff",
          100: "#dce7ff",
          200: "#c0d4ff",
          500: "#3b66f5",
          600: "#274be6",
          700: "#1e39c7",
          900: "#172554",
        },
      },
    },
  },
  plugins: [],
};

export default config;
