import type { Config } from "@react-router/dev/config";
import { createClient } from "contentful";
import { rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { loadEnv } from "vite";

// Same rule as vite.config.ts: only the develop branch build is a draft preview.
const env = loadEnv("production", process.cwd(), "");
const draft = env.WORKERS_CI_BRANCH === "develop";

// /service-projects/:slug pages come from Contentful; the slug rule matches normalizeProject().
async function projectPaths() {
  const client = createClient({
    space: env.VITE_CONTENTFUL_SPACE_ID,
    environment: env.VITE_CONTENTFUL_ENVIRONMENT || "master",
    timeout: 5_000, // see app/lib/contentful.ts
    retryLimit: 10,
    ...(draft
      ? { host: "preview.contentful.com", accessToken: env.CONTENTFUL_PREVIEW_ACCESS_TOKEN }
      : { accessToken: env.VITE_CONTENTFUL_ACCESS_TOKEN }),
  });
  const { items } = await client.getEntries({
    content_type: "serviceProject",
    "fields.isActive": true,
    select: ["fields.slug", "fields.title"],
    limit: 1000,
  } as never);
  // fetchProjectBySlug matches on fields.slug, so a project without one would 404 and fail the build.
  return items.flatMap((item) => {
    const { slug, title } = item.fields as { slug?: string; title: string };
    if (slug) return [`/service-projects/${slug}`];
    console.warn(`Skipping project without a slug: ${title}`);
    return [];
  });
}

export default {
  ssr: true,
  future: { v8_viteEnvironmentApi: true },
  // Every content page is static HTML served by the assets layer; the Worker only runs for /api/*.
  // /404 is a static route, so it is listed too. The draft sitemap route answers 404, which cannot be prerendered, so the draft build omits it.
  // concurrency: pages render in parallel; the default (1) took ~37 min for ~40 pages.
  prerender: {
    concurrency: 4,
    paths: async ({ getStaticPaths }) => [
      ...getStaticPaths().filter((path) => !(draft && path === "/sitemap.xml")),
      ...(await projectPaths()),
    ],
  },
  // Runs after prerendering (legacy prerender mode).
  async buildEnd({ reactRouterConfig }) {
    const client = join(reactRouterConfig.buildDirectory, "client");
    // Workers Assets serves /404.html, with a 404 status, for unknown URLs.
    await rename(join(client, "404/index.html"), join(client, "404.html"));
    await rm(join(client, "404"), { recursive: true });
    // What root.tsx's headers() export set when SSR rendered the draft preview. This replaces public/_headers
    // on purpose: no-store everywhere, so the immutable /assets cache rule is dropped for the draft.
    if (draft) await writeFile(join(client, "_headers"), "/*\n  X-Robots-Tag: noindex, nofollow\n  Cache-Control: no-store\n");
  },
} satisfies Config;
