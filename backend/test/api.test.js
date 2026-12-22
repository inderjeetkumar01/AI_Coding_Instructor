import { validateEnvironment, allowedOrigins } from "../src/config/environment.js";
import { chatWithAssistant } from "../src/services/gemini.service.js";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import app from "../src/app.js";
import History from "../src/models/history.model.js";
import { getGeminiClient } from "../src/config/gemini.js";

process.env.JWT_SECRET = randomUUID();
process.env.GEMINI_API_KEY = "test";
let server;
let base;
const token = () => jwt.sign({ userId: new mongoose.Types.ObjectId() }, process.env.JWT_SECRET);

before(async () => {
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  base = "http://127.0.0.1:" + server.address().port;
});

after(() => server.close());

async function request(path, body, auth, method = body ? "POST" : "GET") {
  const headers = { "Content-Type": "application/json" };
  if (auth) headers.Authorization = "Bearer " + auth;
  const res = await fetch(base + "/api/" + path, {
    method, headers, body: JSON.stringify(body),
  });
  return { status: res.status, ...await res.json() };
}

test("health, session guard and malformed inputs", async () => {
  assert.equal((await request("health")).status, 200);
  assert.equal((await request("history")).status, 401);
  assert.equal((await request("auth/login", { email: 42, password: "secret" })).status, 400);
  assert.equal((await request("chat", { message: "hi", conversationId: {} }, token())).status, 400);
  assert.equal((await request("history?before=abc", undefined, token())).status, 400);
});

test("AI limit is shared across endpoints and isolated by user", async () => {
  const user = token();
  for (let i = 0; i < 10; i++) {
    assert.equal((await request("chat", {}, user)).status, 400);
  }
  assert.equal((await request("ai", {}, user)).status, 429);
  assert.equal((await request("ai", {}, token())).status, 400);
});

test("unexpected database errors stay private", async (t) => {
  t.mock.method(History, "find", () => { throw new Error("private detail"); });
  const result = await request("history", undefined, token());
  assert.equal(result.status, 500);
  assert.doesNotMatch(result.message, /private detail/);
});

test("MongoDB registration, chat isolation, pagination and deletion", async (t) => {
  const dbName = "instructor_test_" + randomUUID();
  await mongoose.connect("mongodb://127.0.0.1:27017/" + dbName, { serverSelectionTimeoutMS: 5000 });
  t.after(async () => {
    try {
      await mongoose.connection.dropDatabase();
    } finally {
      await mongoose.disconnect();
    }
  });
  const credentials = { email: "learner@example.com", password: "example123" };
  assert.equal((await request("auth/register", { name: "Learner", ...credentials })).status, 201);
  const { data: { token: user } } = await request("auth/login", credentials);
  const other = token();
  const calls = [];
  let attempts = 0;
  t.mock.method(getGeminiClient().models, "generateContent", async (input) => {
    if (++attempts === 1) throw new TypeError("fetch failed");
    calls.push(input);
    return { text: "example" };
  });
  const first = await request("chat", { message: "Explain JS" }, user);
  assert.equal(first.status, 200);
  assert.equal(attempts, 2);
  assert.equal(await History.countDocuments(), 1);
  const { conversationId } = first.data;
  await request("chat", { message: "More", conversationId }, user);
  assert.deepEqual(calls[1].contents.map(c => c.parts[0].text), ["Explain JS", "example", "More"]);
  await request("chat", { message: "Other", conversationId }, other);
  assert.equal(calls[2].contents.length, 1);
  await request("chat", { message: "New" }, user);
  assert.equal(calls[3].contents.length, 1);

  const userId = jwt.verify(user, process.env.JWT_SECRET).userId;
  await History.insertMany(Array.from({ length: 20 }, () => ({ userId, response: "test" })));
  const page = await request("history", undefined, user);
  assert.equal(page.data.length, 20);
  const rest = await request("history?before=" + page.nextCursor, undefined, user);
  assert.equal(rest.data.length, 3);
  assert.equal(rest.nextCursor, null);
  const grouped = await request("history?group=conversation", undefined, user);
  const older = await request("history?group=conversation&before=" + grouped.nextCursor, undefined, user);
  assert.equal(older.data.length, 2);
  assert.equal(older.data[1].title, "Explain JS");
  assert.equal(older.data[1].message, "More");
  const thread = await request("history?conversationId=" + conversationId, undefined, user);
  assert.deepEqual(thread.data.map(row => row.message), ["More", "Explain JS"]);
  const path = "history/" + rest.data[0]._id;
  assert.equal((await request(path, undefined, other, "DELETE")).status, 404);
  assert.equal((await request(path, undefined, user, "DELETE")).status, 200);
});

test("authentication requests are limited by IP", async () => {
  for (let i = 0; i < 20; i++) await request("auth/login", {});
  assert.equal((await request("auth/register", {})).status, 429);
});

test("persistent fetch failures stop after one retry and return a safe error", async (t) => {
  const generate = t.mock.method(getGeminiClient().models, "generateContent", async () => {
    throw new TypeError("fetch failed");
  });
  const result = await request("chat", { message: "Explain JS" }, token());
  assert.equal(generate.mock.callCount(), 2);
  assert.equal(result.status, 502);
  assert.match(result.message, /AI service/);
  assert.doesNotMatch(result.message, /fetch failed/);
});

test("startup requires credentials and production CORS is opt-in", () => {
  const env = { NODE_ENV: "production", MONGODB_URI: "mongodb://localhost", JWT_SECRET: randomUUID() };
  assert.throws(() => validateEnvironment(env), /GEMINI_API_KEY/);
  env.GEMINI_API_KEY = "test";
  validateEnvironment(env);
  assert.throws(() => validateEnvironment({ ...env, JWT_SECRET: "short" }), /JWT_SECRET/);
  assert.deepEqual(allowedOrigins(env), []);
  env.CORS_ORIGINS = "https://example.org, https://demo.example.org";
  assert.deepEqual(allowedOrigins(env), ["https://example.org", "https://demo.example.org"]);
});

test("a stalled model is aborted at the shared deadline", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let signal;
  t.mock.method(getGeminiClient().models, "generateContent", ({ config }) => {
    signal = config.abortSignal;
    return new Promise(() => {});
  });
  const reply = chatWithAssistant("Explain JS");
  t.mock.timers.tick(45_000);
  await assert.rejects(reply, { statusCode: 504 });
  assert.equal(signal.aborted, true);
});
