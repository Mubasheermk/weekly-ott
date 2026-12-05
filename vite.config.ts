import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Served from https://mubasheermk.github.io/weekly-ott/
export default defineConfig({
  plugins: [react()],
  base: "/weekly-ott/",
});
