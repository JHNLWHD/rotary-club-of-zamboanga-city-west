import { cloudflare } from "@cloudflare/vite-plugin";
import { reactRouter } from "@react-router/dev/vite";
import autoprefixer from "autoprefixer";
import tailwindcss from "tailwindcss";
import { defineConfig } from "vite";
import tsconfigPaths from "vite-tsconfig-paths";

// Workers Builds sets WORKERS_CI_BRANCH; locally it is unset, so only the develop branch build is a draft preview.
export default defineConfig({
  define: {
    'import.meta.env.VITE_SERVICE_PROJECT_DRAFT_PREVIEW': JSON.stringify(
      process.env.WORKERS_CI_BRANCH === 'develop' ? 'true' : 'false',
    ),
  },
  css: {
    postcss: {
      plugins: [tailwindcss, autoprefixer],
    },
  },
  plugins: [cloudflare({ viteEnvironment: { name: "ssr" } }), reactRouter(), tsconfigPaths()],
});
