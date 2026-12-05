import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [tailwindcss(), reactRouter()],
  resolve: {
    tsconfigPaths: true,
  },
  optimizeDeps: {
    include: ["lucide-react"],
  },
  server: {
    // Pre-transform the two primary routes at startup. Without this the first
    // click pays the route's compile cost in the middle of the navigation.
    warmup: {
      clientFiles: [
        "./app/root.tsx",
        "./app/routes/home.tsx",
        "./app/routes/choose-device.tsx",
      ],
      ssrFiles: [
        "./app/root.tsx",
        "./app/routes/home.tsx",
        "./app/routes/choose-device.tsx",
      ],
    },
    proxy: {
      "/api": {
        target: process.env.API_URL ?? "http://127.0.0.1:3000",
        changeOrigin: true,
      },
    },
  },
});
