import { sendChatMessage, fetchHistory } from "./api.js";
import { toast, escapeHtml, renderAnalysis, wireCopyButtons } from "./utils.js";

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

    input.value = "";
    const answer = appendTurn(text);
    await submit(text, answer);
  };

  function appendTurn(text) {
    if (!messages.childElementCount) title.textContent = text.split("\n")[0];
    column.classList.remove("empty");
    const question = document.createElement("div");
    question.className = "message-user";
    question.textContent = text;
    const answer = document.createElement("article");
    answer.className = "message-assistant";
    messages.append(question, answer);
    return answer;
  }

  function showAnswer(answer, response) {
    answer.innerHTML = `<div class="analysis">${renderAnalysis(response)}</div>`;
  }

  async function submit(text, answer) {
    pending = answer;
    answer.innerHTML = '<div class="loading">Thinking…</div>';
    messages.scrollTop = messages.scrollHeight;
    updateInput();
    try {
      const { data } = await sendChatMessage(text, conversationId);
      window.dispatchEvent(new CustomEvent("history-stale"));
      if (pending !== answer) return;
      conversationId = data.conversationId;
      showAnswer(answer, data.response);
    } catch (error) {
      answer.innerHTML = `<div class="result-error">${escapeHtml(error.message)}</div>
        <button class="btn btn-ghost">Retry</button>`;
      answer.querySelector("button").onclick = () => {
        if (pending) return;
        messages.append(answer.previousElementSibling, answer);
        submit(text, answer);
      };
    } finally {
      // A reply from a previous chat must leave the current draft alone.
      if (pending === answer) {
        pending = null;
        updateInput();
      }
    }
  };

  function newChat() {
    pending = null;
    conversationId = undefined;
    messages.replaceChildren();
    title.textContent = "New chat";
    column.classList.add("empty");
    input.value = "";
    updateInput();
    input.focus();
  }

  async function resume(item) {
    const page = await fetchHistory(null, item.conversationId);
    if (!page.data.length) throw new Error("Conversation no longer available.");
    newChat();
    conversationId = item.conversationId;
    for (const turn of page.data.reverse()) {
      showAnswer(appendTurn(turn.message), turn.response);
    }
    title.textContent = item.title || item.message;
    if (page.nextCursor) addOlderButton(page.nextCursor);
    messages.scrollTop = messages.scrollHeight;
  }

  function addOlderButton(cursor) {
    const button = document.createElement("button");
    button.className = "btn btn-ghost";
    button.textContent = "Load earlier messages";
    messages.prepend(button);
    button.onclick = async () => {
      button.disabled = true;
      try {
        const page = await fetchHistory(cursor, conversationId);
        if (!button.isConnected) return;
        button.remove();
        for (const turn of page.data) {
          const answer = appendTurn(turn.message);
          showAnswer(answer, turn.response);
          messages.prepend(answer.previousElementSibling, answer);
        }
        if (page.nextCursor) addOlderButton(page.nextCursor);
      } catch (error) {
        toast(error.message);
        button.disabled = false;
      }
    };
  }

  return { newChat, resume };
}
