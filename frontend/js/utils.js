/* Reusable helpers: toast notifications, safe HTML, analysis renderer. */

// --- Toast notifications (no alert() anywhere) ---
export function toast(message, type = "error") {
  let container = document.getElementById("toast-container");
  if (!container) {
    container = document.createElement("div");
    container.id = "toast-container";
    document.body.appendChild(container);
  }

  const el = document.createElement("div");
  el.className = `toast toast-${type}`;
  el.textContent = message;
  container.appendChild(el);

  setTimeout(() => el.classList.add("toast-show"), 10);
  setTimeout(() => {
    el.classList.remove("toast-show");
    setTimeout(() => el.remove(), 300);
  }, 3500);
}

// --- Escape HTML so AI output can never inject markup ---
export function escapeHtml(text) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// --- Render AI plain-text response as readable analysis HTML.
// Safe: everything is escaped first, then only our own markup is added.
export function renderAnalysis(text) {
  const escaped = escapeHtml(text);
  const parts = escaped.split(/```/); // odd indexes = code blocks
  let html = "";

  parts.forEach((part, i) => {
    if (i % 2 === 1) {
      // Code fence: optional language tag on first line
      const newline = part.indexOf("\n");
      let code = part;
      let language = "Code";
      if (newline > 0 && part.slice(0, newline).trim().length < 20) {
        language = part.slice(0, newline).trim() || "Code";
        code = part.slice(newline + 1);
      }
      html +=
        `<div class="code-block">` +
        `<div class="code-block-bar"><span>${language}</span>` +
        `<button type="button" class="btn-copy">Copy</button></div>` +
        `<pre><code>${code.trim()}</code></pre></div>`;
    } else {
      html += formatProse(part);
    }
  });

  return html || "<p>No response content.</p>";
}

// Plain paragraphs: **bold**, `inline code`, headings (# / ##), lists (- / *).
function formatProse(text) {
  return text
    .split("\n")
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return "";
      if (trimmed === "---") return "<hr>";
      if (trimmed.startsWith("### ")) return `<h4>${inline(trimmed.slice(4))}</h4>`;
      if (trimmed.startsWith("## ")) return `<h3>${inline(trimmed.slice(3))}</h3>`;
      if (trimmed.startsWith("# ")) return `<h3>${inline(trimmed.slice(2))}</h3>`;
      if (/^[-*]\s+/.test(trimmed)) return `<li>${inline(trimmed.replace(/^[-*]\s+/, ""))}</li>`;
      if (/^\d+\.\s+/.test(trimmed)) return `<li>${inline(trimmed.replace(/^\d+\.\s+/, ""))}</li>`;
      return `<p>${inline(trimmed)}</p>`;
    })
    .join("");
}

function inline(text) {
  return text
    .replace(/`([^`]+)`/g, "<code class='inline-code'>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
}

// --- Copy helper with fallback ---
export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      return true;
    } catch {
      return false;
    }
  } finally {
    const el = document.querySelector("body > textarea:last-child");
    if (el && el.parentElement === document.body && !el.id) el.remove();
  }
}

// --- Date formatting ---
export function formatDate(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// --- Wire copy buttons inside a container (event delegation) ---
export function wireCopyButtons(container) {
  container.addEventListener("click", async (e) => {
    const btn = e.target.closest(".btn-copy");
    if (!btn) return;
    const ok = await copyText(btn.closest(".code-block").querySelector("code").textContent);
    if (ok) {
      const original = btn.textContent;
      btn.textContent = "Copied";
      setTimeout(() => (btn.textContent = original), 1500);
      toast("Code copied to clipboard", "success");
    } else {
      toast("Copy failed. Select the code manually.");
    }
  });
}
