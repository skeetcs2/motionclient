import { reactRouter } from "@react-router/dev/vite";
import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [cloudflare({ viteEnvironment: { name: "ssr" }, inspectorPort: false }), tailwindcss(), reactRouter()],
  resolve: { tsconfigPaths: true },
  // Dev/preview only: allow the sandbox preview proxy host.
  // Port 9229 is used for the app, so the Worker inspector (default 9229) is disabled.
  server: { host: "0.0.0.0", port: 9229, strictPort: true, allowedHosts: [".e2b.app", "localhost"] },
  preview: { host: "0.0.0.0", port: 4173, allowedHosts: [".e2b.app", "localhost"] },
});
