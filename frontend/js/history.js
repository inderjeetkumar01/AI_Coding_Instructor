/* History drawer: grouped list, detail modal, delete. Reuses existing history API. */
import { fetchHistory, deleteHistoryItem } from "./api.js";
import { toast, escapeHtml, renderAnalysis, formatDate } from "./utils.js";

let items = [];
let stale = true;

export function initHistory() {
  const list = document.getElementById("history-list");
  const empty = document.getElementById("history-empty");
  const modal = document.getElementById("history-modal");
  const modalBody = document.getElementById("modal-body");
  const confirmModal = document.getElementById("confirm-modal");

  let pendingDeleteId = null;

  window.addEventListener("history-stale", () => (stale = true));

  document.getElementById("new-chat-btn").addEventListener("click", () => {
    window.newChat();
    closeDrawer();
  });

  list.addEventListener("click", (e) => {
    const item = e.target.closest("[data-open]");
    if (item) openDetail(item.dataset.open);
  });

  modal.querySelector("[data-close]").addEventListener("click", () => modal.classList.remove("open"));
  modal.addEventListener("click", (e) => {
    if (e.target === modal) modal.classList.remove("open");
  });

  // Delete happens from the detail modal.
  document.getElementById("modal-delete-btn").addEventListener("click", () => {
    pendingDeleteId = modal.dataset.id;
    confirmModal.classList.add("open");
  });
  confirmModal.querySelector("[data-cancel]").addEventListener("click", () => {
    pendingDeleteId = null;
    confirmModal.classList.remove("open");
  });
  document.getElementById("confirm-delete-btn").addEventListener("click", async () => {
    if (!pendingDeleteId) return;
    try {
      await deleteHistoryItem(pendingDeleteId);
      items = items.filter((h) => h._id !== pendingDeleteId);
      modal.classList.remove("open");
      render();
      toast("History deleted", "success");
    } catch (error) {
      toast(error.message);
    } finally {
      pendingDeleteId = null;
      confirmModal.classList.remove("open");
    }
  });

  // Title shown for a record: chat message, or old language·operation record.
  function titleOf(h) {
    if (h.message) return h.message.split("\n")[0].slice(0, 60);
    return `${h.language || ""} · ${h.operation || "analysis"}`;
  }

  function groupOf(h) {
    const day = new Date(h.createdAt);
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfYesterday = new Date(startOfToday.getTime() - 86400000);
    if (day >= startOfToday) return "Today";
    if (day >= startOfYesterday) return "Yesterday";
    return "Earlier";
  }

  function openDetail(id) {
    const item = items.find((h) => h._id === id);
    if (!item) return;
    modal.dataset.id = id;

    // New chat records show the question; old analysis records show code.
    const sourceHtml = item.message
      ? `<h4>You asked</h4><div class="message-text">${escapeHtml(item.message)}</div>`
      : `<h4>Input code</h4><pre class="detail-code"><code>${escapeHtml(item.code || "")}</code></pre>`;

    modalBody.innerHTML =
      `<div class="detail-meta"><span class="muted">${formatDate(item.createdAt)}</span></div>` +
      sourceHtml +
      `<h4>AI CODING INSTRUCTER</h4><div class="analysis">${renderAnalysis(item.response)}</div>`;
    modal.classList.add("open");
    closeDrawer();
  }

  async function loadHistory() {
    list.innerHTML = `<div class="history-loading">Loading history...</div>`;
    empty.classList.add("hidden");
    try {
      // Backend returns { success, data: [ { _id, message?, language?, operation?, code?, response, createdAt } ] }
      const data = await fetchHistory();
      items = data.data;
      stale = false;
      render();
    } catch (error) {
      list.innerHTML = `<div class="history-loading">Failed to load history.</div>`;
      toast(error.message);
    }
  }

  function render() {
    if (!items.length) {
      list.innerHTML = "";
      empty.classList.remove("hidden");
      return;
    }
    empty.classList.add("hidden");
    const groups = ["Today", "Yesterday", "Earlier"];
    list.innerHTML = groups
      .map((g) => {
        const groupItems = items.filter((h) => groupOf(h) === g);
        if (!groupItems.length) return "";
        return (
          `<div class="history-group"><div class="history-group-title">${g}</div>` +
          groupItems
            .map(
              (h) =>
                `<button type="button" class="history-row" data-open="${h._id}" title="${escapeHtml(titleOf(h))}">` +
                `${escapeHtml(titleOf(h))}</button>`
            )
            .join("") +
          `</div>`
        );
      })
      .join("");
  }

  function closeDrawer() {
    document.getElementById("sidebar").classList.remove("open");
    document.getElementById("sidebar-backdrop").classList.remove("open");
  }

  // Load lazily when the drawer opens, and refresh after each new chat reply.
  window.reloadHistoryIfStale = () => {
    if (stale) loadHistory();
  };
}
