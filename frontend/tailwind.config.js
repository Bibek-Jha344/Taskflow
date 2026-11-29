/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#172321",
        muted: "#77827f",
        line: "#e8edeb",
        canvas: "#f6f8f7",
        brand: "#137c68",
        "brand-dark": "#0c5d4e"
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"]
      },
      boxShadow: {
        soft: "0 10px 40px rgba(24, 53, 46, 0.06)"
      }
    }
  },
  plugins: []
};
