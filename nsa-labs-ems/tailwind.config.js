/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: "#1B75BC",
          dark: "#145a91",
          soft: "#e7f2fa",
        },
      },
      fontFamily: {
        sans: ["Cairo", "Segoe UI", "Tahoma", "sans-serif"],
      },
    },
  },
  plugins: [],
};
