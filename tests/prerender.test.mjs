import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { check } from "prettier";
import ts from "typescript";

const require = createRequire(import.meta.url);
const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

// Route paths from app/routes.ts, as React Router sees them (index route is "/").
const routePaths = [...read("../app/routes.ts").matchAll(/\b(index|route)\(\s*(?:"([^"]*)")?/g)]
  .map(([, kind, path]) => (kind === "index" ? "/" : `/${path}`));
const staticPaths = routePaths.filter((path) => !path.includes(":") && !path.includes("*"));

function loadConfig({ branch, entries = [], created = [] } = {}) {
  const { outputText } = ts.transpileModule(read("../react-router.config.ts"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  });
  const exports = {};
  const imports = {
    contentful: { createClient: (options) => { created.push(options); return { getEntries: async () => ({ items: entries }) }; } },
    vite: { loadEnv: () => ({ WORKERS_CI_BRANCH: branch, VITE_CONTENTFUL_SPACE_ID: "space", CONTENTFUL_PREVIEW_ACCESS_TOKEN: "preview" }) },
  };
  runInNewContext(outputText, {
    exports,
    process: { cwd: () => "/", env: {} },
    require: (id) => imports[id] ?? require(id),
  });
  return exports.default;
}

test("the wrangler config serves prerendered pages from assets and runs the Worker only for /api/*", () => {
  const { config } = ts.parseConfigFileTextToJson("wrangler.jsonc", read("../wrangler.jsonc"));
  assert.deepEqual(config.assets.run_worker_first, ["/api/*"]);
  assert.equal(config.assets.html_handling, "drop-trailing-slash");
  assert.equal(config.assets.not_found_handling, "404-page");
  assert.equal(config.workers_dev, false);
  assert.deepEqual(config.previews, {});
});

test("every route is prerendered: static routes, service project slugs and 404.html", async () => {
  const entries = [{ fields: { slug: "feeding-program", title: "Ignored" } }, { fields: { title: "Water Well Project" } }];
  const config = loadConfig({ entries });
  assert.equal(config.prerender.concurrency, 4);
  const paths = await config.prerender.paths({ getStaticPaths: () => staticPaths });
  for (const path of ["/", "/contact", "/thank-you", "/robots.txt", "/sitemap.xml", "/the-fortress", "/404"]) {
    assert.ok(paths.includes(path), `${path} must be prerendered`);
  }
  assert.ok(paths.includes("/service-projects/feeding-program"));
  // fetchProjectBySlug matches fields.slug, so a project without one is skipped instead of failing the build.
  assert.ok(!paths.some((path) => path.includes("water-well")));
  // A new dynamic route must be enumerated in react-router.config.ts, or it would 404 once deployed.
  assert.deepEqual(routePaths.filter((path) => path.includes(":") || path.includes("*")), ["/service-projects/:slug", "/*"]);
});

test("only the develop build reads drafts, and it does not prerender the draft-only 404 sitemap", async () => {
  const created = [];
  const production = await loadConfig({ branch: "main", created }).prerender.paths({ getStaticPaths: () => staticPaths });
  assert.equal(created[0].host, undefined);
  assert.ok(production.includes("/sitemap.xml"));
  const draft = await loadConfig({ branch: "develop", created }).prerender.paths({ getStaticPaths: () => staticPaths });
  assert.equal(created[1].host, "preview.contentful.com");
  assert.equal(created[1].accessToken, "preview");
  assert.ok(!draft.includes("/sitemap.xml"));
});

// Runs after `npm run build`; `npm run check` runs before it, so it is skipped there.
test("build output has an HTML file for every static route and a 404.html", { skip: !existsSync(new URL("../build/client/404.html", import.meta.url)) }, () => {
  for (const path of staticPaths.filter((path) => path !== "/404")) {
    const file = path === "/" ? "index.html" : /\.\w+$/.test(path) ? path.slice(1) : `${path.slice(1)}/index.html`;
    assert.ok(existsSync(new URL(`../build/client/${file}`, import.meta.url)), `${path} -> build/client/${file}`);
  }
  assert.match(read("../build/client/404.html"), /noindex, nofollow/);
});

test("README.md is Prettier-clean", async () => {
  assert.ok(await check(read("../README.md"), { filepath: "README.md" }), "run `npx prettier --write README.md`");
});

test("a failed Contentful fetch fails the Workers Builds build instead of baking a fallback page", () => {
  assert.match(read("../vite.config.ts"), /'globalThis\.__STRICT_CONTENT__': JSON\.stringify\(Boolean\(process\.env\.WORKERS_CI\)\)/);
  for (const path of ["../app/lib/contentful-api.ts", "../app/root.tsx"]) {
    const source = read(path);
    const catches = source.match(/\} catch \(error\) \{/g)?.length ?? 0;
    const guards = source.match(/\} catch \(error\) \{\n\s*if \(globalThis\.__STRICT_CONTENT__\) throw error;/g)?.length ?? 0;
    assert.equal(guards, catches, `${path}: every catch must rethrow in the strict build`);
  }
});

test("the Worker answers unknown /api paths with a plain 404 instead of rendering the app", () => {
  assert.match(read("../workers/app.ts"), /startsWith\("\/api\/"\)\) return new Response\("Not found", \{ status: 404 \}\)/);
});
