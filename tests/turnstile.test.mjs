import assert from "node:assert/strict";
import { afterEach, mock, test } from "node:test";
import { hasTurnstileToken, mountTurnstile, TURNSTILE_SCRIPT } from "../app/lib/turnstile.ts";

// No DOM library in this repo: fakes stand in for the window, document and script tag.
function fakes(hostname = "club.test") {
  const listeners = new Set();
  const script = {
    id: "",
    src: "",
    async: false,
    addEventListener: (_, fn) => listeners.add(fn),
    removeEventListener: (_, fn) => listeners.delete(fn),
  };
  const appended = [];
  const doc = {
    getElementById: () => appended[0] ?? null,
    createElement: () => script,
    head: { appendChild: (node) => appended.push(node) },
  };
  let n = 0;
  const api = { render: mock.fn(() => `widget-${++n}`), remove: mock.fn() };
  const win = { location: { hostname } };
  const load = () => {
    win.turnstile = api;
    [...listeners].forEach((fn) => fn());
  };
  return { win, doc, api, script, listeners, appended, load };
}
const mount = (f, sitekey = "site-key") => mountTurnstile({}, sitekey, { win: f.win, doc: f.doc });
const calls = (fn) => fn.mock.calls.length;

afterEach(() => mock.restoreAll());

test("renders once the explicit-render script has loaded, adding the script only once", () => {
  const f = fakes();
  mount(f);
  assert.equal(f.script.src, `${TURNSTILE_SCRIPT}?render=explicit`);
  mount(f); // a second mount reuses the in-flight script
  assert.equal(f.appended.length, 1);
  f.load();
  assert.equal(calls(f.api.render), 2); // one render per mount
});

test("never renders twice into the same container, even if load fires twice", () => {
  const f = fakes();
  mount(f);
  f.load();
  f.load();
  assert.equal(calls(f.api.render), 1);
});

test("renders immediately when the script is already loaded", () => {
  const f = fakes();
  f.win.turnstile = f.api;
  mount(f);
  assert.equal(calls(f.api.render), 1);
  assert.equal(f.appended.length, 0);
});

test("removes the widget by id on unmount", () => {
  const f = fakes();
  f.win.turnstile = f.api;
  mount(f).unmount();
  assert.deepEqual(f.api.remove.mock.calls[0].arguments, ["widget-1"]);
});

test("unmount cancels a pending render: listener removed, late load ignored", () => {
  const f = fakes();
  mount(f).unmount();
  assert.equal(f.listeners.size, 0);
  f.load();
  assert.equal(calls(f.api.render), 0);
  assert.equal(calls(f.api.remove), 0);
});

test("a StrictMode mount/unmount/mount leaves exactly one live widget", () => {
  const f = fakes();
  f.win.turnstile = f.api;
  mount(f).unmount();
  mount(f);
  assert.equal(calls(f.api.render) - calls(f.api.remove), 1);
});

test("a missing site key is logged once on a production host; nothing renders and nothing throws", () => {
  const error = mock.method(console, "error", () => undefined);
  const f = fakes("club.test");
  const handle = mount(f, "");
  assert.equal(calls(error), 1);
  assert.match(String(error.mock.calls[0].arguments[0]), /VITE_TURNSTILE_SITE_KEY/);
  assert.equal(f.appended.length, 0);
  handle.unmount();
});

test("a missing site key stays quiet on localhost", () => {
  const error = mock.method(console, "error", () => undefined);
  mount(fakes("localhost"), "");
  assert.equal(calls(error), 0);
});

test("hasTurnstileToken needs a non-empty string", () => {
  assert.equal(hasTurnstileToken({ "cf-turnstile-response": "tok" }), true);
  assert.equal(hasTurnstileToken({ "cf-turnstile-response": "" }), false);
  assert.equal(hasTurnstileToken({}), false);
  assert.equal(hasTurnstileToken({ "cf-turnstile-response": new File([], "x") }), false);
});
