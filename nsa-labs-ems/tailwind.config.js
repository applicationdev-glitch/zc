/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: "rgb(var(--nsa-blue) / <alpha-value>)",
          dark: "rgb(var(--nsa-blue-deep) / <alpha-value>)",
          soft: "rgb(var(--nsa-blue-soft) / <alpha-value>)",
        },
        slate: {
          50: "#f4f8fb",
          100: "#e6eef6",
          200: "#d2e0ec",
          300: "#b7c9d8",
          400: "#7f97ab",
          500: "#5d7589",
          600: "#44596b",
          700: "#314556",
          800: "#1d3142",
          900: "#12263a",
        },
      },
      fontFamily: {
        sans: ["Instrument Sans", "IBM Plex Sans Arabic", "sans-serif"],
        display: ["Instrument Serif", "IBM Plex Sans Arabic", "serif"],
      },
    },
  },
  plugins: [],
};
