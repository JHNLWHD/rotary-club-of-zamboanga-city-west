import { cloudflare } from "@cloudflare/vite-plugin";
import { reactRouter } from "@react-router/dev/vite";
import autoprefixer from "autoprefixer";
import tailwindcss from "tailwindcss";
import { defineConfig } from "vite";
import tsconfigPaths from "vite-tsconfig-paths";

// Workers Builds sets WORKERS_CI_BRANCH; locally it is unset, so only the develop branch build is a draft preview.
export default defineConfig({
  define: {
    // Workers Builds only: every `if (globalThis.__STRICT_CONTENT__) throw error` in a Contentful catch block
    // fails the build instead of baking an empty page into the deploy. Unset locally and in tests.
    'globalThis.__STRICT_CONTENT__': JSON.stringify(Boolean(process.env.WORKERS_CI)),
    'import.meta.env.VITE_SERVICE_PROJECT_DRAFT_PREVIEW': JSON.stringify(
      process.env.WORKERS_CI_BRANCH === 'develop' ? 'true' : 'false',
    ),
  },
  css: {
    postcss: {
      plugins: [tailwindcss, autoprefixer],
    },
  },
  plugins: [
    // Prerendering runs the server build in Node, and React Router cannot find a server build
    // whose chunk is shared with these dynamic imports. They only run in the browser.
    {
      name: "ssr-client-only-stubs",
      enforce: "pre",
      applyToEnvironment: (environment) => environment.name === "ssr",
      resolveId: (id) => (id === "posthog-js" || id === "react-pdf" ? "\0client-only-stub" : null),
      load: (id) => (id === "\0client-only-stub" ? "export default {};" : null),
    },
    cloudflare({ viteEnvironment: { name: "ssr" } }),
    reactRouter(),
    tsconfigPaths(),
  ],
});
