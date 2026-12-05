import { GoogleGenAI } from "@google/genai";

// Official Gemini SDK initialization (verified against @google/genai docs).
// Package: @google/genai (replaces the old @google/generative-ai package).
// Usage: new GoogleGenAI({ apiKey }) -> ai.models.generateContent({ model, contents })

let client = null;

// Lazily create the client so importing this file never crashes
// when GEMINI_API_KEY is missing. The error is thrown only when AI is used.
export const getGeminiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not defined in environment variables");
  }

  if (!client) {
    client = new GoogleGenAI({ apiKey });
  }

  return client;
};

// Default model. Override with GEMINI_MODEL in .env if needed.
// NOTE: gemini-2.x models (e.g. gemini-2.5-flash) return 404
// "no longer available to new users" — use a 3.x flash model.
export const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash";

// Fallback models tried in order if the primary is overloaded (503) or not found (404).
export const GEMINI_FALLBACK_MODELS = ["gemini-3.5-flash-lite", "gemini-3-flash-preview", "gemini-3.1-flash-lite"];
