/* Login / register / logout / session guard. */
import { registerUser, loginUser, setToken, setUser, getUser, clearAuth, isAuthenticated } from "./api.js";
import { toast } from "./utils.js";

const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

// Redirect logged-in users away from auth pages.
export function redirectIfAuthenticated() {
  if (isAuthenticated()) window.location.href = "index.html";
}

// Protect app pages. Shows a session-expired notice when redirected by a 401.
export function requireAuth() {
  if (!isAuthenticated()) {
    window.location.href = "login.html";
    return null;
  }
  if (new URLSearchParams(window.location.search).get("expired") === "1") {
    toast("Your session has expired. Please log in again.");
  }
  return getUser();
}

export function logout() {
  clearAuth();
  window.location.href = "login.html";
}

// --- Login page wiring ---
export function initLoginPage() {
  redirectIfAuthenticated();
  if (new URLSearchParams(window.location.search).get("expired") === "1") {
    toast("Your session has expired. Please log in again.");
  }

  const form = document.getElementById("login-form");
  const btn = document.getElementById("login-btn");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    if (!email || !password) return toast("Email and password are required.");
    if (!isValidEmail(email)) return toast("Please enter a valid email address.");

    btn.disabled = true;
    btn.textContent = "Logging in...";
    try {
      // Backend returns { success, message, data: { token, user } }
      const data = await loginUser(email, password);
      setToken(data.data.token);
      setUser(data.data.user);
      toast("Login successful", "success");
      window.location.href = "index.html";
    } catch (error) {
      toast(error.message);
      btn.disabled = false;
      btn.textContent = "Login";
    }
  });
}

// --- Register page wiring ---
export function initRegisterPage() {
  redirectIfAuthenticated();

  const form = document.getElementById("register-form");
  const btn = document.getElementById("register-btn");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = document.getElementById("name").value.trim();
    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;
    const confirm = document.getElementById("confirm-password").value;

    if (!name || !email || !password || !confirm) return toast("All fields are required.");
    if (!isValidEmail(email)) return toast("Please enter a valid email address.");
    if (password.length < 6) return toast("Password must be at least 6 characters.");
    if (password !== confirm) return toast("Passwords do not match.");

    btn.disabled = true;
    btn.textContent = "Creating account...";
    try {
      await registerUser(name, email, password);
      toast("Account created successfully. Please log in.", "success");
      window.location.href = "login.html";
    } catch (error) {
      toast(error.message); // e.g. 409 "Email is already registered."
      btn.disabled = false;
      btn.textContent = "Create account";
    }
  });
}
