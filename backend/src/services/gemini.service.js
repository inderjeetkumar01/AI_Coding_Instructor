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

const callGemini = async (contents, config) => {
  const ai = getGeminiClient();

  // Primary + fallbacks (deduped). Old 2.x defaults 404 for new API keys,
  // and some 3.x models transiently 503 when overloaded — so try the next one.
  const modelsToTry = [GEMINI_MODEL, ...GEMINI_FALLBACK_MODELS].filter(
    (m, i, arr) => m && arr.indexOf(m) === i
  );

  let lastError = null;

  for (const model of modelsToTry) {
    try {
      const response = await ai.models.generateContent({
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
      lastError = error;
      console.error(`Gemini error (model=${model}):`, error.message);

      // Retry on "model not available" (404) or transient overload (503/UNAVAILABLE).
      const msg = error.message || "";
      const status = error.status || error.statusCode;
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

  // Attach a status code so the controller returns 502 instead of 200.
  // Keep the client message generic (don't leak provider details),
  // full error is already logged above.
  console.error("Gemini error:", lastError?.message);
  const err = new Error("Failed to get response from AI service");
  err.statusCode = 502;
  throw err;
};
