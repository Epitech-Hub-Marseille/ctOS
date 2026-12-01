import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

/** In development /api (REST and WebSocket) goes to the server, so the console is same-origin like behind nginx. */
export default defineConfig({
  plugins: [react()],
  server: { proxy: { "/api": { target: "http://localhost:8080", ws: true } } },
});
