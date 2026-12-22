import { requireAuth, logout } from "./auth.js";
import { initChat } from "./chat.js";
import { initHistory } from "./history.js";

const user = requireAuth();
if (user) {
  const name = user.name || user.email || "User";
  document.querySelector("#sidebar-user-name").textContent = name;
  document.querySelector("#user-avatar").textContent = name[0].toUpperCase();
  document.querySelector("#logout-btn").onclick = logout;
  setupWorkspace();
}

function setupWorkspace() {
  const mobile = matchMedia("(max-width: 760px)");
  const sidebar = document.querySelector("#sidebar");
  const toggle = document.querySelector("#menu-toggle");
  const { newChat, resume } = initChat();
  const refresh = initHistory(closeDrawer, resume);

  function showSidebar(visible) {
    sidebar.hidden = !visible;
    toggle.setAttribute("aria-expanded", String(visible));
    if (visible) refresh();
  }

  function closeDrawer() {
    if (mobile.matches) showSidebar(false);
  }

  toggle.onclick = () => showSidebar(sidebar.hidden);
  document.querySelector("#sidebar-backdrop").onclick = closeDrawer;
  document.querySelector("#new-chat-btn").onclick = () => {
    closeDrawer();
    newChat();
  };
  document.querySelector("#clear-chat").onclick = newChat;
  mobile.onchange = () => showSidebar(!mobile.matches);
  showSidebar(!mobile.matches);
}
