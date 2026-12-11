import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: "#0b1220",
        card: "#111c33",
        // IMPORTANTE: "green" precisa ser uma escala com DEFAULT.
        // Como string simples ("#22c55e"), ela substituía toda a paleta
        // verde do Tailwind e classes como bg-green-600, bg-green-100 e
        // text-green-200 não geravam CSS nenhum — foi isso que deixou o
        // botão CTA da página /p/[slug] branco (texto branco, sem fundo).
        // DEFAULT mantém bg-green/text-green/border-green do painel.
        green: {
          DEFAULT: "#22c55e",
          50: "#f0fdf4",
          100: "#dcfce7",
          200: "#bbf7d0",
          300: "#86efac",
          400: "#4ade80",
          500: "#22c55e",
          600: "#16a34a",
          700: "#15803d",
          800: "#166534",
          900: "#14532d",
          950: "#052e16",
        },
      },
      fontFamily: {
        sans: ["Plus Jakarta Sans", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
export default config;
