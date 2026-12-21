/* Centralized API layer + token storage. Single place for the backend URL. */

import { API_BASE_URL } from "../config.js";

const TOKEN_KEY = "codeassist_token";
const USER_KEY = "codeassist_user";

// --- Token / user storage (centralized, no scattered localStorage calls) ---
export const setToken = (token) => localStorage.setItem(TOKEN_KEY, token);
export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const removeToken = () => localStorage.removeItem(TOKEN_KEY);

export const setUser = (user) => localStorage.setItem(USER_KEY, JSON.stringify(user));
export const getUser = () => {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY));
  } catch {
    return null;
  }
};
export const clearAuth = () => {
  removeToken();
  localStorage.removeItem(USER_KEY);
};

export const isAuthenticated = () => Boolean(getToken());

// --- Fetch wrapper: adds JSON headers + JWT, parses response, handles 401 ---
export async function apiFetch(path, { method = "GET", body, auth = false } = {}) {
  const headers = { "Content-Type": "application/json" };

  if (auth) {
    const token = getToken();
    if (!token) {
      handleUnauthorized();
      throw new Error("Not authenticated. Please log in.");
    }
    headers["Authorization"] = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (error) {
    throw new Error("Unable to connect to the server. Is the backend running?");
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    throw new Error("Unexpected server response.");
  }

  if (response.status === 401 && auth) {
    handleUnauthorized();
    throw new Error(data.message || "Your session has expired. Please log in again.");
  }

  if (!response.ok) {
    throw new Error(data.message || "Something went wrong. Please try again.");
  }

  return data;
}

function handleUnauthorized() {
  clearAuth();
  if (!window.location.pathname.endsWith("login.html")) {
    window.location.href = "login.html?expired=1";
  }
}

// --- Backend endpoints (exact shapes from backend controllers) ---
export const registerUser = (name, email, password) =>
  apiFetch("/api/auth/register", { method: "POST", body: { name, email, password } });

export const loginUser = (email, password) =>
  apiFetch("/api/auth/login", { method: "POST", body: { email, password } });

export const analyzeCode = (language, code, operation) =>
  apiFetch("/api/ai", { method: "POST", auth: true, body: { language, code, operation } });

// Conversational coding assistant (new chat UI).
export const sendChatMessage = (message, conversationId) =>
  apiFetch("/api/chat", { method: "POST", auth: true, body: { message, conversationId } });

export const fetchHistory = (before) =>
  apiFetch(before ? `/api/history?before=${encodeURIComponent(before)}` : "/api/history", { auth: true });

export const deleteHistoryItem = (id) =>
  apiFetch(`/api/history/${id}`, { method: "DELETE", auth: true });
