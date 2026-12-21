/* Chat conversation: messages, input dock, send flow, New Chat. */
import { sendChatMessage } from "./api.js";
import { toast, escapeHtml, renderAnalysis, wireCopyButtons } from "./utils.js";

export function initChat() {
  const messages = document.getElementById("messages");
  const welcome = document.getElementById("chat-welcome");
  const form = document.getElementById("chat-form");
  const input = document.getElementById("chat-input");
  const sendBtn = document.getElementById("send-btn");

  let conversationId;
  let sending = false;
  let hasMessages = false;

  wireCopyButtons(messages); // delegation: covers all future messages

  // Auto-expand input up to a max height.
  input.addEventListener("input", () => {
    input.style.height = "auto";
    input.style.height = Math.min(input.scrollHeight, 160) + "px";
    sendBtn.disabled = sending || input.value.trim() === "";
  });

  // Enter = send, Shift+Enter = new line.
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      form.requestSubmit();
    }
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text || sending) return;

    sending = true;
    sendBtn.disabled = true;
    input.value = "";
    input.style.height = "auto";

    appendUserMessage(text);
    const loadingEl = appendLoading();

    try {
      // A reply arriving after New Chat belongs to the detached conversation.
      const data = await sendChatMessage(text, conversationId);
      if (loadingEl.isConnected) conversationId = data.data.conversationId;
      loadingEl.replaceWith(buildAssistantMessage(data.data.response));
      window.dispatchEvent(new CustomEvent("history-stale"));
    } catch (error) {
      loadingEl.replaceWith(buildErrorMessage(error.message));
      toast(error.message);
    } finally {
      sending = false;
      sendBtn.disabled = input.value.trim() === "";
      input.focus();
    }
  });

  function startConversation() {
    if (!hasMessages) {
      hasMessages = true;
      welcome.classList.add("hidden");
    }
  }

  function scrollToBottom() {
    messages.scrollTop = messages.scrollHeight;
  }

  function appendUserMessage(text) {
    startConversation();
    const el = document.createElement("div");
    el.className = "message message-user";
    el.innerHTML =
      `<div class="message-role">You</div>` +
      `<div class="message-text">${escapeHtml(text)}</div>`;
    messages.appendChild(el);
    scrollToBottom();
  }

  function appendLoading() {
    const el = document.createElement("div");
    el.className = "message message-assistant";
    el.innerHTML =
      `<div class="message-role"><span class="brand-mark brand-mark-sm">&gt;_</span> AI CODING INSTRUCTOR</div>` +
      `<div class="loading"><span class="dot"></span><span class="dot"></span>` +
      `<span class="dot"></span><span class="loading-text">Analyzing...</span></div>`;
    messages.appendChild(el);
    scrollToBottom();
    return el;
  }

  function buildAssistantMessage(responseText) {
    const el = document.createElement("div");
    el.className = "message message-assistant";
    el.innerHTML =
      `<div class="message-role"><span class="brand-mark brand-mark-sm">&gt;_</span> AI CODING INSTRUCTOR</div>` +
      `<div class="analysis">${renderAnalysis(responseText)}</div>`;
    scrollToBottom();
    return el;
  }

  function buildErrorMessage(message) {
    const el = document.createElement("div");
    el.className = "message message-assistant";
    el.innerHTML =
      `<div class="message-role"><span class="brand-mark brand-mark-sm">&gt;_</span> AI CODING INSTRUCTOR</div>` +
      `<div class="result-error">${escapeHtml(message)}</div>`;
    scrollToBottom();
    return el;
  }

  // + New Chat: clear the visible conversation only (DB history untouched).
  window.newChat = () => {
    conversationId = undefined;
    messages.innerHTML = "";
    messages.appendChild(welcome);
    welcome.classList.remove("hidden");
    hasMessages = false;
  };
}
