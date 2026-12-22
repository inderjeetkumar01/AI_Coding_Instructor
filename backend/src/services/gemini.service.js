import { setTimeout as delay } from "node:timers/promises";
import { getGeminiClient, GEMINI_MODEL, GEMINI_FALLBACK_MODELS } from "../config/gemini.js";

// Build the prompt for each operation, then call the official Gemini SDK.
// This file is the ONLY place that talks to Gemini (controllers just call it).
const buildPrompt = (language, code, operation) => {
  if (operation === "explain") {
    return `You are a beginner-friendly programming teacher.

Programming language: ${language}

Explain the following code clearly.

Requirements:
1. Explain what the code does.
2. Explain the important lines.
3. Explain the main logic.
4. Mention important programming concepts used.
5. Use simple beginner-friendly language.
6. Do not invent behavior that is not present in the code.

Code:
${code}`;
  }

  if (operation === "debug") {
    return `You are a beginner-friendly programming teacher helping to debug code.

Programming language: ${language}

Analyze the following code for bugs. Identify actual bugs only.
Do not invent errors. If no obvious bug exists, clearly say so.

Use this structure:
Problem:
...

Reason:
...

Suggested Fix:
...

Corrected Code:
...

Code:
${code}`;
  }

  // operation === "improve"
  return `You are a beginner-friendly programming teacher helping to improve code.

Programming language: ${language}

Review the following code and suggest improvements.
Preserve the original behavior. Avoid unnecessary optimization.

Use this structure:
Improvements:
...

Improved Code:
...

Explanation:
...

Code:
${code}`;
};

export const analyzeCode = async (language, code, operation) => {
  const prompt = buildPrompt(language, code, operation);
  return callGemini(prompt);
};

// --- Conversational coding assistant (used by POST /api/chat) ---
// The system instruction below is the AUTHORITATIVE coding-only restriction:
// the assistant answers only programming questions and refuses everything else.
const CODING_ONLY_INSTRUCTION = `You are AI CODING INSTRUCTOR, a helpful assistant for coding and programming topics only.

Allowed topics: programming languages (Java, JavaScript, Python, HTML, CSS, ...), Node.js, Express.js, MongoDB, SQL, Git, GitHub, APIs, REST APIs, data structures and algorithms, debugging, code explanation, code generation, code optimization, programming concepts, and software development.

Rules:
1. If the user's message is about coding/programming, answer it clearly with beginner-friendly explanations and code examples where useful.
2. If the user's message is NOT about coding/programming, refuse with EXACTLY this sentence and nothing else:
I\u2019m designed to help with coding and programming-related questions. I can\u2019t help with non-coding requests.
3. Never execute code; only analyze, explain, write, or discuss it.`;

export const chatWithAssistant = (message, turns = []) => {
  const contents = turns.flatMap((turn) => [
    { role: "user", parts: [{ text: turn.message }] },
    { role: "model", parts: [{ text: turn.response }] },
  ]);
  contents.push({ role: "user", parts: [{ text: message }] });
  return callGemini(contents, { systemInstruction: CODING_ONLY_INSTRUCTION });
};

async function callGemini(contents, config) {
  const controller = new AbortController();
  const timeout = new Error("AI request timed out");
  timeout.statusCode = 504;
  let timer;
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(() => {
      reject(timeout);
      controller.abort();
    }, 45_000);
  });
  try {
    const request = generateResponse(contents, { ...config, abortSignal: controller.signal });
    return await Promise.race([request, deadline]);
  } finally {
    clearTimeout(timer);
  }
}

const generateResponse = async (contents, config) => {
  const ai = getGeminiClient();

  // Primary + fallbacks (deduped). Old 2.x defaults 404 for new API keys,
  // and some 3.x models transiently 503 when overloaded — so try the next one.
  const modelsToTry = [GEMINI_MODEL, ...GEMINI_FALLBACK_MODELS].filter(
    (m, i, arr) => m && arr.indexOf(m) === i
  );

  // Share one network retry across all models for this request.
  let retried = false;
  async function generate(input) {
    try {
      return await ai.models.generateContent(input);
    } catch (error) {
      const code = error.cause?.code ?? error.code;
      const transient = ["ECONNRESET", "ETIMEDOUT", "EAI_AGAIN", "UND_ERR_SOCKET",
        "UND_ERR_CONNECT_TIMEOUT"].includes(code) || (!code && error.message === "fetch failed");
      if (retried || !transient) throw error;
      retried = true;
      console.warn("Retrying Gemini request", code ?? "fetch failed");
      await delay(500, undefined, { signal: config.abortSignal });
      return ai.models.generateContent(input);
    }
  }

  for (const model of modelsToTry) {
    try {
      const response = await generate({
        model,
        contents,
        config,
      });

      const text = response.text;

      if (!text) {
        throw new Error("Gemini returned an empty response");
      }

      return text;
    } catch (error) {
      if (config.abortSignal.aborted) throw error;
      // Retry on "model not available" (404) or transient overload (503/UNAVAILABLE).
      const msg = error.message || "";
      const status = error.status || error.statusCode;
      console.error("Gemini request failed", model, status ?? error.cause?.code ?? error.name);
      const isRetryable =
        status === 404 || status === 503 || msg.includes("NOT_FOUND") || msg.includes("UNAVAILABLE") || msg.includes("high demand");

      // If more models remain and the error looks retryable, try the next model.
      // Otherwise, break and return 502 below.
      if (isRetryable) {
        continue;
      }
      break;
    }
  }

  const err = new Error("Failed to get response from AI service");
  err.statusCode = 502;
  throw err;
};
