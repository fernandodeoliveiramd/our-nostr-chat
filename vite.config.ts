import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import {
  type OpcoesCsp,
  construirArquivoHeaders,
  construirCsp,
} from "./scripts/csp";

/**
 * CSP só no build de produção (não atrapalha `npm run dev` nem o HMR): injeta o `<meta>` no
 * HTML e emite o `_headers` do Cloudflare Pages com a mesma política (SPEC §7).
 */
function pluginCsp(opcoes: OpcoesCsp): Plugin {
  return {
    name: "cliente-nostr:csp",
    apply: "build",
    transformIndexHtml() {
      return [
        {
          tag: "meta",
          attrs: {
            "http-equiv": "Content-Security-Policy",
            content: construirCsp(opcoes),
          },
          injectTo: "head-prepend",
        },
      ];
    },
    generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: "_headers",
        source: construirArquivoHeaders(opcoes),
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ".", "VITE_");
  return {
    // Sem recursos embutidos como data: (a política só libera data: para imagens)
    build: { assetsInlineLimit: 0 },
    plugins: [
      react(),
      VitePWA({
        registerType: "autoUpdate",
        // Script de registro em arquivo externo (`registerSW.js`), compatível com `script-src 'self'`
        injectRegister: "script",
        includeAssets: [],
        manifest: {
          name: "Dunas Chat",
          short_name: "Dunas Chat",
          description: "Compartilhe textos e links com o seu grupo.",
          lang: "pt-BR",
          dir: "ltr",
          display: "standalone",
          start_url: "/",
          scope: "/",
          theme_color: "#FF4278",
          background_color: "#FF4278",
          icons: [
            { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
            { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
            {
              src: "/icon-maskable-512.png",
              sizes: "512x512",
              type: "image/png",
              purpose: "maskable",
            },
          ],
          share_target: {
            action: "/compartilhar",
            method: "GET",
            params: { title: "title", text: "text", url: "url" },
          },
        },
        workbox: {
          // Só o "casco" do app (HTML, JS, CSS, fontes, ícones). Nada de cache em tempo de
          // execução: o relay (WebSocket) e o Worker de prévia nunca passam pelo service worker.
          globPatterns: ["**/*.{html,js,css,png,woff2,webmanifest}"],
          navigateFallback: "/index.html",
          runtimeCaching: [],
          cleanupOutdatedCaches: true,
        },
      }),
      pluginCsp({
        relayUrl: env.VITE_RELAY_URL,
        previewUrl: env.VITE_PREVIEW_URL,
      }),
    ],
  };
});
