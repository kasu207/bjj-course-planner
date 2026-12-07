import { defineConfig } from "vitest/config";
import { VitePWA } from "vite-plugin-pwa";

// GitHub Pages serves the app under /<repo>/, local dev under /. The base path
// comes from the environment so the same build works on Pages and on a custom domain.
const base = process.env.BASE_PATH ?? "/";

export default defineConfig({
  base,
  plugins: [
    VitePWA({
      registerType: "autoUpdate",
      // Precache everything: the app is used on the mat, where gym Wi-Fi is often missing.
      workbox: { globPatterns: ["**/*.{js,css,html,svg,png,woff2}"] },
      includeAssets: ["icon.svg", "apple-touch-icon.png"],
      manifest: {
        name: "BJJ Course Planner",
        short_name: "BJJ Planner",
        description: "Kursplaner und Rundentimer fuer BJJ-Konzeptspiele",
        lang: "de",
        theme_color: "#123a66",
        background_color: "#08182b",
        display: "standalone",
        orientation: "portrait",
        start_url: base,
        scope: base,
        // PNG icons, because Android's install prompt and iOS home screen ignore SVG icons.
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
          { src: "icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
        ],
      },
    }),
  ],
  test: {
    include: ["src/**/*.test.ts", "scripts/**/*.test.ts"],
    environment: "node",
  },
});
