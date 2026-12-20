import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsConfigPaths from "vite-tsconfig-paths";
import { nitro } from "nitro/vite";

export default defineConfig({
  plugins: [
    tsConfigPaths(),
    tailwindcss(),
    tanstackStart({
      // Picks the production server runtime. Change this to match where you
      // actually deploy — e.g. "vercel" if this follows your other projects
      // onto Vercel, or "bun"/"cloudflare-module" for other targets.
      target: "node-server",
      server: { entry: "server" },
    }),
    nitro(),
    viteReact(),
  ],
  // Pre-bundle deps up front so a mid-session re-optimization can't load two React copies.
  optimizeDeps: {
    include: [
      "lucide-react",
      "input-otp",
      "sonner",
      "@radix-ui/react-dialog",
      "@radix-ui/react-slot",
      "class-variance-authority",
    ],
  },
  server: {
    port: 8080,
  },
});