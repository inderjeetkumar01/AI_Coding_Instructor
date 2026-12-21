import { sendChatMessage } from "./api.js";
import { escapeHtml, renderAnalysis, wireCopyButtons } from "./utils.js";

export function initChat() {
  const column = document.querySelector(".chat-column");
  const messages = document.querySelector("#messages");
  const title = document.querySelector("#chat-title");
  const form = document.querySelector("#chat-form");
  const input = document.querySelector("#chat-input");
  const send = document.querySelector("#send-btn");
  let conversationId;
  let pending = null;

  wireCopyButtons(messages);

  function updateInput() {
    input.style.height = "auto";
    input.style.height = Math.min(input.scrollHeight, 160) + "px";
    send.disabled = Boolean(pending) || !input.value.trim();
  }

  for (const example of document.querySelectorAll(".examples button")) {
    example.onclick = () => {
      input.value = example.lastChild.textContent;
      updateInput();
      input.focus();
    };
  }

  input.oninput = updateInput;
  input.onkeydown = (event) => {
    if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      form.requestSubmit();
    }
  };

  form.onsubmit = async (event) => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text || pending) return;

    if (!messages.childElementCount) title.textContent = text.split("\n")[0];
    column.classList.remove("empty");
    const question = document.createElement("div");
    question.className = "message-user";
    question.textContent = text;
    const answer = document.createElement("article");
    answer.className = "message-assistant";
    answer.innerHTML = '<div class="loading">Thinking…</div>';
    messages.append(question, answer);
    messages.scrollTop = messages.scrollHeight;
    pending = answer;
    input.value = "";
    updateInput();

    try {
      const { data } = await sendChatMessage(text, conversationId);
      window.dispatchEvent(new CustomEvent("history-stale"));
      if (pending !== answer) return;
      conversationId = data.conversationId;
      answer.innerHTML = `<div class="analysis">${renderAnalysis(data.response)}</div>`;
    } catch (error) {
      answer.innerHTML = `<div class="result-error">${escapeHtml(error.message)}</div>`;
    } finally {
      // A reply from a previous chat must leave the current draft alone.
      if (pending === answer) {
        pending = null;
        updateInput();
      }
    }
  };

  return function newChat() {
    pending = null;
    conversationId = undefined;
    messages.replaceChildren();
    title.textContent = "New chat";
    column.classList.add("empty");
    input.value = "";
    updateInput();
    input.focus();
  };
}
