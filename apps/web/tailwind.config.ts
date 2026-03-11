import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#eefbf7",
          100: "#d5f5ec",
          500: "#14b87a",
          700: "#0f7f56"
        }
      }
    }
  },
  plugins: []
};

export default config;
