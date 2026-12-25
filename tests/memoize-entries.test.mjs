import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";

const { outputText } = ts.transpileModule(readFileSync(new URL("../app/lib/memoize-entries.ts", import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
});
const { memoizeEntries } = (() => {
  const exports = {};
  runInNewContext(outputText, { exports });
  return exports;
})();

function fakeClient(respond = async (query) => ({ items: [query] })) {
  const queries = [];
  return { queries, getEntries: (query) => { queries.push(query); return respond(query); } };
}

test("a production build sends each distinct Contentful query once", async () => {
  const client = fakeClient();
  const { queries } = client;
  const memoized = memoizeEntries(client, true);
  const [first, second] = await Promise.all([
    memoized.getEntries({ content_type: "event" }),
    memoized.getEntries({ content_type: "event" }),
  ]);
  assert.equal(first, second);
  assert.deepEqual((await memoized.getEntries({ content_type: "event", limit: 1 })).items, [{ content_type: "event", limit: 1 }]);
  assert.equal(queries.length, 2);
});

test("a failed query is not remembered, so the next page asks again", async () => {
  let attempts = 0;
  const memoized = memoizeEntries(fakeClient(async () => {
    attempts += 1;
    if (attempts === 1) throw new Error("offline");
    return { items: [] };
  }), true);
  await assert.rejects(memoized.getEntries({ content_type: "event" }), /offline/);
  assert.deepEqual((await memoized.getEntries({ content_type: "event" })).items, []);
});

test("development asks Contentful every time, so edits show on reload", async () => {
  const client = fakeClient();
  await memoizeEntries(client, false).getEntries({ content_type: "event" });
  await client.getEntries({ content_type: "event" });
  assert.equal(client.queries.length, 2);
});
