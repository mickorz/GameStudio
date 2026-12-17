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
          soft: "rgb(25 25 25)", // 卡片底色（appllama app-card-soft-surface 同值）
          hover: "rgb(38 36 34)",
        },
        surface: {
          DEFAULT: "rgb(33 32 32)", // appllama surface
          raised: "rgb(50 49 49)", // appllama surface-raised（卡片 hover）
        },
        sep: {
          DEFAULT: "rgb(247 245 243 / 12%)", // appllama border-sep（白基色低透明）
          strong: "rgb(247 245 243 / 26%)",
        },
        brand: {
          DEFAULT: "rgb(240 220 200)", // 羊驼米色强调（appllama accent 同值）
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
      boxShadow: {
        // appllama catalog-card-shadow 实测值
        "catalog-card":
          "inset 0 1px 0 rgb(255 255 255/5%), 0 1px 2px rgb(0 0 0/35%), 0 10px 28px rgb(0 0 0/28%)",
        // appllama filter-active-shadow
        "filter-active": "0 5px 18px rgb(0 0 0/24%)",
      },
      transitionTimingFunction: {
        // appllama ease-spring
        spring: "cubic-bezier(.32,.72,0,1)",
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
