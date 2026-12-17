import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

const require = createRequire(import.meta.url);
const { ChakraProvider, defaultSystem } = require("@chakra-ui/react");
function load(path, imports = {}) {
  const { outputText } = ts.transpileModule(readFileSync(new URL(path, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  });
  const exports = {};
  runInNewContext(outputText, {
    exports, URL,
    require: (id) => imports[id] ?? (id.startsWith("~/lib/") ? load(`../app/lib/${id.slice(6)}.ts`) : require(id)),
  });
  return exports;
}

const section = load("../app/components/homepage/ContactSection.tsx", {
  "../ui/TurnstileWidget": { TurnstileWidget: () => createElement("div", { "data-turnstile": "" }) },
});
const thankYou = load("../app/routes/thank-you.tsx");
const contactData = {
  meetingInfo: { day: "Friday", time: "6 PM", location: "Club venue", address: "Zamboanga City" },
  contactInfo: { email: "club@example.org", facebookUrl: "https://example.org/club", facebookHandle: "Club" },
};

function contactRoute(data = contactData, query = "") {
  return load("../app/routes/contact.tsx", {
    "../components/homepage/ContactSection": section,
    "../components/ui/ComingSoon": { ComingSoon: ({ title }) => createElement("h1", null, title) },
    "./thank-you": thankYou,
    "react-router": {
      useRouteLoaderData: () => ({ contactData: data }),
      useSearchParams: () => [new URLSearchParams(query)],
    },
  });
}

function render(Component) {
  return renderToStaticMarkup(createElement(ChakraProvider, { value: defaultSystem }, createElement(Component)));
}

test("contact form posts to the Worker with a honeypot, Turnstile and accessible labels", () => {
  const html = render(contactRoute().default);
  const form = html.match(/<form\b[\s\S]*?<\/form>/)?.[0];
  assert.ok(form);
  const fieldNames = [...form.matchAll(/<(?:input|textarea)\b[^>]*\bname="([^"]+)"/g)].map((match) => match[1]).sort();
  assert.deepEqual(fieldNames, ["bot-field", "email", "message", "name"]);
  for (const attribute of ['name="contact"', 'method="POST"', 'action="/api/contact"']) {
    assert.ok(form.includes(attribute), attribute);
  }
  assert.doesNotMatch(form, /netlify|form-name/i);
  assert.ok(form.includes("data-turnstile"), "Turnstile widget sits inside the form");
  for (const field of ["name", "email", "message"]) {
    assert.ok(form.includes(`for="contact-${field}"`));
    const control = form.match(new RegExp(`<(?:input|textarea)\\b[^>]*id="contact-${field}"[^>]*>`))?.[0];
    assert.ok(control, `Missing ${field} control`);
    assert.match(control, /required=""/);
  }
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
});

test("a failed submission redirects to /contact?error=1, which explains it above the form", () => {
  assert.doesNotMatch(render(contactRoute().default), /role="alert"/);
  const html = render(contactRoute(contactData, "error=1").default);
  assert.match(html, /role="alert"[^>]*>Your message could not be sent/);
  assert.match(html, /<form\b/);
});

test("no static page shadows the SSR /thank-you route and nothing depends on Netlify", () => {
  for (const path of ["../public/thank-you", "../public/forms.html", "../netlify.toml"]) {
    assert.equal(existsSync(new URL(path, import.meta.url)), false, path);
  }
  assert.ok(existsSync(new URL("../app/routes/thank-you.tsx", import.meta.url)));
  assert.match(readFileSync(new URL("../app/routes.ts", import.meta.url), "utf8"), /route\("thank-you", "routes\/thank-you\.tsx"\)/);
});

test("legacy success URL uses the reviewed confirmation without an app POST handler", () => {
  const contact = contactRoute(contactData, "success=true");
  assert.equal(contact.action, undefined);
  assert.equal(thankYou.action, undefined);
  const html = render(contact.default);
  assert.equal(html, render(thankYou.default));
  assert.match(html, /Thank you for reaching out/);
  assert.match(html, /href="\/"/);
  assert.doesNotMatch(html, /<form\b|within (?:7 days|24 hours)/);
  assert.ok(thankYou.meta().some((entry) => entry.name === "robots" && entry.content === "noindex, nofollow"));
  assert.match(render(contactRoute(contactData, "success=false").default), /<form\b/);
});

test("missing contact data keeps the fallback, including the legacy success URL", () => {
  for (const data of [null, {}, { meetingInfo: contactData.meetingInfo }]) {
    const html = render(contactRoute(data, "success=true").default);
    assert.match(html, /Contact information is being updated/);
    assert.doesNotMatch(html, /<form\b/);
  }
});
