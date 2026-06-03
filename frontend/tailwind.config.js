/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "#001018",
        cardBg: "rgba(0, 28, 39, 0.45)",
        cardBorder: "rgba(76, 124, 144, 0.2)",
        brandCyan: "#00d9fd",
        brandPurple: "#83aaff",
        brandAmber: "#F59E0B",
        brandRed: "#ff716c",
      }
    },
  },
  plugins: [],
}
