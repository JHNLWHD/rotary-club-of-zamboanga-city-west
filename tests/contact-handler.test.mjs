import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { handleContact } from "../workers/contact.ts";

const SITEVERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const RESEND = "https://api.resend.com/emails";
// sha256('tok-123'), computed independently with `shasum -a 256`.
const TOKEN_HASH = "c8963414bf6c4c869eeac5f8a057c3dc574d422f1b108397b66f67bab3d2f981";

const env = {
  TURNSTILE_SECRET_KEY: "turnstile-secret-value",
  RESEND_API_KEY: "re_secret_api_key",
  CONTACT_TO_EMAIL: "club@recipient.test",
  CONTACT_FROM_EMAIL: "site@sender.test",
};
const goodFields = {
  name: "Jamie Cruz",
  email: "jamie@example.com",
  message: "Please review this record.",
  "cf-turnstile-response": "tok-123",
};

function upstream({ verify, resend } = {}) {
  return mock.fn(async (url) => {
    const target = String(url);
    if (target === SITEVERIFY) return Response.json(verify ?? { success: true, hostname: "club.test" });
    if (target === RESEND) {
      if (resend instanceof Error) throw resend;
      return resend ?? Response.json({ id: "email-1" });
    }
    throw new Error(`unexpected upstream ${target}`);
  });
}

function post(fields = goodFields, init = {}) {
  const json = init.json ?? false;
  return new Request("https://club.test/api/contact", {
    method: init.method ?? "POST",
    headers: {
      "content-type": json ? "application/json" : "application/x-www-form-urlencoded",
      origin: "https://club.test",
      "cf-connecting-ip": "203.0.113.9",
      accept: "application/json",
      ...init.headers,
    },
    body: init.body ?? (json ? JSON.stringify(fields) : new URLSearchParams(fields).toString()),
  });
}
// A browser's native <form> post: no JSON Accept.
function nativePost(fields = goodFields, init = {}) {
  const request = post(fields, init);
  request.headers.set("accept", "text/html,application/xhtml+xml,*/*;q=0.8");
  return request;
}

async function run(request, fetchMock = upstream(), testEnv = env) {
  const response = await handleContact(request, testEnv, fetchMock);
  return { response, fetchMock, text: await response.clone().text() };
}
const urls = (fetchMock) => fetchMock.mock.calls.map((c) => String(c.arguments[0]));
function resendCall(fetchMock) {
  const call = fetchMock.mock.calls.find((c) => String(c.arguments[0]) === RESEND);
  assert.ok(call, "Resend was called");
  const init = call.arguments[1];
  return { headers: new Headers(init.headers), body: JSON.parse(String(init.body)) };
}

test("non-POST methods get 405 with Allow: POST", async () => {
  const { response, fetchMock } = await run(new Request("https://club.test/api/contact"));
  assert.equal(response.status, 405);
  assert.equal(response.headers.get("allow"), "POST");
  assert.equal(fetchMock.mock.callCount(), 0);
});

for (const type of ["text/plain", "multipart/form-data; boundary=x", ""]) {
  test(`content-type ${JSON.stringify(type)} gets 415`, async () => {
    const { response, fetchMock } = await run(nativePost(goodFields, { headers: { "content-type": type }, body: "x=1" }));
    assert.equal(response.status, 415);
    assert.equal(fetchMock.mock.callCount(), 0);
  });
}

test("a cross-origin Origin gets 403, even for a native form post", async () => {
  const { response, fetchMock } = await run(nativePost(goodFields, { headers: { origin: "https://evil.test" } }));
  assert.equal(response.status, 403);
  assert.equal(fetchMock.mock.callCount(), 0);
});

test("a request with no Origin header is accepted; JSON bodies work", async () => {
  const request = post();
  request.headers.delete("origin");
  assert.equal((await run(request)).response.status, 200);
  assert.equal((await run(post(goodFields, { json: true }))).response.status, 200);
});

test("an oversized body is rejected while streaming, without Content-Length", async () => {
  const chunk = new TextEncoder().encode("a".repeat(4096));
  let sent = 0;
  const body = new ReadableStream({
    pull(controller) {
      if (sent++ >= 64) return controller.close();
      controller.enqueue(chunk);
    },
  });
  const request = new Request("https://club.test/api/contact", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", origin: "https://club.test" },
    body,
    duplex: "half",
  });
  const { response, fetchMock } = await run(request);
  assert.equal(response.status, 413);
  assert.ok(sent < 64, "stopped reading early");
  assert.equal(fetchMock.mock.callCount(), 0);
});

test("an oversized declared Content-Length gets 413", async () => {
  const { response } = await run(post(goodFields, { headers: { "content-length": "999999" } }));
  assert.equal(response.status, 413);
});

test("no CORS headers; Cache-Control: no-store on every outcome", async () => {
  for (const request of [post(), nativePost(), nativePost({}), post(goodFields, { headers: { origin: "https://evil.test" } }), new Request("https://club.test/api/contact")]) {
    const { response } = await run(request);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.deepEqual([...response.headers.keys()].filter((k) => k.startsWith("access-control-")), []);
  }
});

const invalid = [
  ["name", "n".repeat(101)],
  ["email", "a".repeat(250) + "@example.com"],
  ["message", "m".repeat(5001)],
  ["name", ""],
  ["message", "   "],
  ["email", "not-an-email"],
  ["email", "jamie@example.com\r\nBcc: evil@example.com"],
  ["email", "two@example.com, other@example.com"],
  ["cf-turnstile-response", ""],
  ["cf-turnstile-response", "t".repeat(2049)],
];
for (const [field, value] of invalid) {
  test(`${field} = ${JSON.stringify(value.slice(0, 20))} (${value.length} chars) is a 400 with no upstream call`, async () => {
    const { response, fetchMock } = await run(post({ ...goodFields, [field]: value }));
    assert.equal(response.status, 400);
    assert.equal(fetchMock.mock.callCount(), 0);
  });
}

test("an overlong pathological email is rejected quickly with no upstream call", async () => {
  const email = "a@" + ".".repeat(30000) + ",";
  const started = performance.now();
  const { response, fetchMock } = await run(post({ ...goodFields, email }));
  assert.ok(performance.now() - started < 100, "rejected in under 100 ms");
  assert.equal(response.status, 400);
  assert.equal(fetchMock.mock.callCount(), 0);
});

test("an email of exactly 254 chars is accepted; 255 is a 400", async () => {
  const ofLength = (n) => "a".repeat(n - "@example.com".length) + "@example.com";
  assert.equal((await run(post({ ...goodFields, email: ofLength(254) }))).response.status, 200);
  const bad = await run(post({ ...goodFields, email: ofLength(255) }));
  assert.equal(bad.response.status, 400);
  assert.equal(bad.fetchMock.mock.callCount(), 0);
});

test("a missing token is a 400; a 2048-char token is fine", async () => {
  const { "cf-turnstile-response": _omit, ...noToken } = goodFields;
  assert.equal((await run(post(noToken))).response.status, 400);
  assert.equal((await run(post({ ...goodFields, "cf-turnstile-response": "t".repeat(2048) }))).response.status, 200);
});

test("honeypot submissions silently succeed and send nothing", async () => {
  const { response, fetchMock, text } = await run(post({ ...goodFields, "bot-field": "gotcha" }));
  assert.equal(response.status, 200);
  assert.deepEqual(JSON.parse(text), { ok: true });
  assert.equal(fetchMock.mock.callCount(), 0);
  const native = await run(nativePost({ ...goodFields, "bot-field": "gotcha" }));
  assert.equal(native.response.status, 303);
  assert.equal(native.response.headers.get("location"), "/thank-you");
});

test("siteverify gets the secret, the token and the client IP", async () => {
  const { fetchMock } = await run(post());
  const [url, init] = fetchMock.mock.calls[0].arguments;
  assert.equal(url, SITEVERIFY);
  assert.equal(init.method, "POST");
  assert.deepEqual(Object.fromEntries(new URLSearchParams(String(init.body))), {
    secret: "turnstile-secret-value",
    response: "tok-123",
    remoteip: "203.0.113.9",
  });
});

for (const code of ["invalid-input-response", "timeout-or-duplicate"]) {
  test(`failed verification (${code}) is a 400 and sends no email`, async () => {
    const fetchMock = upstream({ verify: { success: false, "error-codes": [code] } });
    const { response, text } = await run(post(), fetchMock);
    assert.equal(response.status, 400);
    assert.deepEqual(JSON.parse(text), { ok: false, error: "verification" });
    assert.deepEqual(urls(fetchMock), [SITEVERIFY]);
  });
}

test("an unreachable siteverify is a retryable 503", async () => {
  const fetchMock = mock.fn(async () => { throw new Error("network down"); });
  const { response, text } = await run(post(), fetchMock);
  assert.equal(response.status, 503);
  assert.deepEqual(JSON.parse(text), { ok: false, error: "retry" });
});

test("siteverify is bounded by a timeout; a timeout is a retryable 503 that leaks nothing", async () => {
  const fetchMock = mock.fn(async () => { throw new DOMException("signal timed out for tok-123", "TimeoutError"); });
  const { response, text } = await run(post(), fetchMock);
  const init = fetchMock.mock.calls[0].arguments[1];
  assert.ok(init.signal instanceof AbortSignal);
  assert.equal(init.signal.aborted, false);
  assert.equal(response.status, 503);
  assert.deepEqual(JSON.parse(text), { ok: false, error: "retry" });
  assert.ok(!text.includes("tok-123"));
});

test("ALLOWED_HOSTNAMES is enforced when set and skipped when unset", async () => {
  const strict = { ...env, ALLOWED_HOSTNAMES: "club.example, www.example" };
  assert.equal((await run(post(), upstream(), strict)).response.status, 400);
  assert.equal((await run(post(), upstream({ verify: { success: true, hostname: "www.example" } }), strict)).response.status, 200);
  assert.equal((await run(post(), upstream({ verify: { success: true, hostname: "anything.test" } }))).response.status, 200);
});

test("one Resend email: env-only recipients, subject from the name, idempotency key", async () => {
  const { response, fetchMock, text } = await run(post());
  assert.equal(response.status, 200);
  assert.deepEqual(JSON.parse(text), { ok: true });
  const { headers, body } = resendCall(fetchMock);
  assert.equal(headers.get("authorization"), "Bearer re_secret_api_key");
  assert.equal(headers.get("content-type"), "application/json");
  assert.equal(headers.get("idempotency-key"), TOKEN_HASH);
  assert.equal(body.from, "site@sender.test");
  assert.deepEqual(body.to, ["club@recipient.test"]);
  assert.equal(body.reply_to, "jamie@example.com");
  assert.equal(body.subject, "[Rotary Club of Zamboanga City West website] Message from Jamie Cruz");
  assert.match(body.text, /Please review this record\./);
  assert.match(body.text, /Jamie Cruz/);
});

test("the request cannot choose recipients or sender", async () => {
  const evil = "evil@example.com";
  const { fetchMock } = await run(post({ ...goodFields, to: evil, from: evil, cc: evil, bcc: evil, reply_to: evil, replyTo: evil, subject: "Hijack", CONTACT_TO_EMAIL: evil }));
  const { body } = resendCall(fetchMock);
  assert.deepEqual(Object.keys(body).sort(), ["from", "reply_to", "subject", "text", "to"]);
  assert.deepEqual(body.to, ["club@recipient.test"]);
  assert.equal(body.from, "site@sender.test");
  assert.equal(body.reply_to, "jamie@example.com");
  assert.ok(!JSON.stringify(body).includes(evil));
});

test("CR/LF is stripped from the name in the subject and header line", async () => {
  const { fetchMock } = await run(post({ ...goodFields, name: "Jamie\r\nBcc: evil@example.com\nCruz" }));
  const { body } = resendCall(fetchMock);
  assert.doesNotMatch(body.subject, /[\r\n]/);
  assert.doesNotMatch(body.text.split("\n")[0], /\r/);
});

test("a Resend failure is a retryable 502 and leaks nothing", async () => {
  const fetchMock = upstream({ resend: new Response(JSON.stringify({ message: "API key re_secret_api_key is invalid" }), { status: 401 }) });
  const { response, text } = await run(post(), fetchMock);
  assert.equal(response.status, 502);
  assert.deepEqual(JSON.parse(text), { ok: false, error: "retry" });
  for (const secret of ["re_secret_api_key", "turnstile-secret-value", "club@recipient.test", "invalid"]) assert.ok(!text.includes(secret));
  const thrown = await run(post(), upstream({ resend: new Error("socket hang up for jamie@example.com") }));
  assert.equal(thrown.response.status, 502);
  assert.ok(!thrown.text.includes("socket") && !thrown.text.includes("jamie"));
});

test("the Resend call is bounded by a timeout; a timeout is a retryable 502 that leaks nothing", async () => {
  const fetchMock = upstream({ resend: new DOMException("timed out for jamie@example.com", "TimeoutError") });
  const { response, text } = await run(post(), fetchMock);
  const resendCall = fetchMock.mock.calls.find((c) => String(c.arguments[0]) === RESEND);
  assert.ok(resendCall.arguments[1].signal instanceof AbortSignal);
  assert.equal(response.status, 502);
  assert.deepEqual(JSON.parse(text), { ok: false, error: "retry" });
  assert.ok(!text.includes("jamie"));
});

test("nothing identifying is logged", async () => {
  const spies = ["log", "info", "warn", "error"].map((m) => mock.method(console, m, () => undefined));
  try {
    await run(post(), upstream({ resend: new Response("x", { status: 500 }) }));
    await run(post(), upstream({ verify: { success: false } }));
    const logged = JSON.stringify(spies.flatMap((s) => s.mock.calls.map((c) => c.arguments)));
    for (const pii of ["jamie@example.com", "Please review", "203.0.113.9", "re_secret_api_key"]) assert.ok(!logged.includes(pii), pii);
  } finally {
    mock.restoreAll();
  }
});

test("without a JSON Accept, protocol rejections stay plain text", async () => {
  const { response, text } = await run(nativePost(goodFields, { headers: { "content-type": "text/plain" } }));
  assert.equal(response.status, 415);
  assert.match(response.headers.get("content-type"), /^text\/plain/);
  assert.ok(!text.includes("{"));
});

for (const key of ["TURNSTILE_SECRET_KEY", "RESEND_API_KEY", "CONTACT_TO_EMAIL", "CONTACT_FROM_EMAIL"]) {
  test(`${key} unset: 500 with no upstream call`, async () => {
    const { response, fetchMock, text } = await run(post(), upstream(), { ...env, [key]: "" });
    assert.equal(response.status, 500);
    assert.deepEqual(JSON.parse(text), { ok: false, error: "config" });
    assert.equal(fetchMock.mock.callCount(), 0);
  });
}

test("rate limit per client IP when a limiter is bound", async () => {
  const limit = mock.fn(async () => ({ success: false }));
  const { response, fetchMock } = await run(post(), upstream(), { ...env, CONTACT_LIMITER: { limit } });
  assert.deepEqual(limit.mock.calls[0].arguments, [{ key: "203.0.113.9" }]);
  assert.equal(response.status, 429);
  assert.equal(fetchMock.mock.callCount(), 0);
});

// Native <form> posts (no JSON Accept) are answered with a redirect, so the no-JS flow works.
test("a native form post redirects 303 to /thank-you on success", async () => {
  const { response } = await run(nativePost());
  assert.equal(response.status, 303);
  assert.equal(response.headers.get("location"), "/thank-you");
  assert.equal(response.headers.get("cache-control"), "no-store");
});

for (const [label, request, fetchMock, testEnv] of [
  ["invalid fields", () => nativePost({ ...goodFields, email: "nope" }), upstream(), env],
  ["failed verification", () => nativePost(), upstream({ verify: { success: false } }), env],
  ["unreachable siteverify", () => nativePost(), mock.fn(async () => { throw new Error("down"); }), env],
  ["Resend failure", () => nativePost(), upstream({ resend: new Response("x", { status: 500 }) }), env],
  ["rate limit", () => nativePost(), upstream(), { ...env, CONTACT_LIMITER: { limit: async () => ({ success: false }) } }],
  ["missing config", () => nativePost(), upstream(), { ...env, RESEND_API_KEY: "" }],
]) {
  test(`a native form post redirects 303 to /contact?error=1 on ${label}`, async () => {
    const { response } = await run(request(), fetchMock, testEnv);
    assert.equal(response.status, 303);
    assert.equal(response.headers.get("location"), "/contact?error=1");
    assert.equal(response.headers.get("cache-control"), "no-store");
  });
}
