import type { Config } from "tailwindcss";

// 设计 token 实测自 appllama 归档 CSS（thirdparties/appllama .../_next/static/css/）
// 语义变量为 rgb 三元组，如 --color-ink: 13 13 13
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: {
          DEFAULT: "rgb(13 13 13)", // 页面底色
          deep: "rgb(15 15 15)",
          soft: "rgb(25 25 25)", // 卡片底色
          hover: "rgb(38 36 34)",
        },
        brand: {
          DEFAULT: "rgb(240 220 200)", // 羊驼米色强调
          bright: "rgb(251 235 217)",
          deep: "rgb(217 191 163)",
          ink: "rgb(43 39 37)",
        },
        label: {
          primary: "rgb(247 247 247)",
          secondary: "rgb(174 174 174)",
          tertiary: "rgb(122 122 122)",
        },
        field: "rgb(33 32 32)",
        divider: "rgb(240 220 200 / 14%)",
        critical: "rgb(239 119 89)",
      },
      fontFamily: {
        sans: [
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "PingFang SC",
          "Microsoft YaHei",
          "sans-serif",
        ],
        mono: ["ui-monospace", "Cascadia Mono", "Consolas", "monospace"],
      },
    },
  },
  plugins: [],
};
export default config;
