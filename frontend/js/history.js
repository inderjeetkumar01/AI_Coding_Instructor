/* History drawer: grouped list, detail modal, delete. Reuses existing history API. */
import { fetchHistory, deleteHistoryItem } from "./api.js";
import { toast, escapeHtml, renderAnalysis, formatDate, wireCopyButtons } from "./utils.js";

let items = [];
let stale = true;
let nextCursor;
let loading = false;

export function initHistory(closeDrawer, resume) {
  const list = document.getElementById("history-list");
  const sidebar = document.getElementById("sidebar");
  const empty = document.getElementById("history-empty");
  const modal = document.getElementById("history-modal");
  const modalBody = document.getElementById("modal-body");
  const confirmModal = document.getElementById("confirm-modal");

  const resumeButton = document.getElementById("resume-btn");
  let pendingDeleteId = null;

  wireCopyButtons(modalBody);
  window.addEventListener("history-stale", () => {
    stale = true;
    if (!sidebar.hidden && !loading) loadHistory();
  });

  list.addEventListener("click", (e) => {
    if (e.target.closest("[data-more]")) return loadHistory(nextCursor);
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
      await loadHistory();
      modal.classList.remove("open");
      toast("Answer deleted", "success");
    } catch (error) {
      toast(error.message);
    } finally {
      pendingDeleteId = null;
      confirmModal.classList.remove("open");
    }
  });

  // Title shown for a record: chat message, or old language·operation record.
  function titleOf(h) {
    if (h.message) return (h.title || h.message).split("\n")[0].slice(0, 60);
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
    modal.querySelector("h3").textContent = item.conversationId ? "Latest answer" : "Saved answer";
    resumeButton.hidden = !item.conversationId;
    resumeButton.onclick = async () => {
      resumeButton.disabled = true;
      try {
        await resume(item);
        modal.classList.remove("open");
      } catch (error) {
        toast(error.message);
      } finally {
        resumeButton.disabled = false;
      }
    };

    // New chat records show the question; old analysis records show code.
    const sourceHtml = item.message
      ? `<h4>You asked</h4><div class="message-text">${escapeHtml(item.message)}</div>`
      : `<h4>Input code</h4><pre class="detail-code"><code>${escapeHtml(item.code || "")}</code></pre>`;

    modalBody.innerHTML =
      `<div class="detail-meta"><span class="muted">${formatDate(item.createdAt)}</span></div>` +
      sourceHtml +
      `<h4>Instructor</h4><div class="analysis">${renderAnalysis(item.response)}</div>`;
    modal.classList.add("open");
    closeDrawer();
  }

  async function loadHistory(before) {
    if (loading) return;
    loading = true;
    if (!before) {
      stale = false;
      list.innerHTML = '<div class="history-loading">Loading history...</div>';
      empty.classList.add("hidden");
    }
    try {
      const page = await fetchHistory(before);
      items = before ? items.concat(page.data) : page.data;
      nextCursor = page.nextCursor;
      if (stale && !sidebar.hidden) queueMicrotask(() => loadHistory());
      render();
    } catch (error) {
      if (!before) {
        stale = true;
        list.innerHTML = '<div class="history-loading">Failed to load history.</div>';
      }
      toast(error.message);
    } finally {
      loading = false;
    }
  }

  function render() {
    if (!items.length && !nextCursor) {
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
    if (nextCursor) {
      list.insertAdjacentHTML("beforeend", '<button type="button" class="history-row" data-more>Load more</button>');
    }
  }

  return function refresh() {
    if (stale && !loading) loadHistory();
  };
}
