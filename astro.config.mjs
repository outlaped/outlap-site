import { defineConfig } from "astro/config";

// Endereço provisório no GitHub Pages; trocar quando houver domínio próprio.
export default defineConfig({
  site: "https://outlaped.github.io",
  base: "/outlap-site",
  trailingSlash: "always",
  build: { format: "directory" },
});
