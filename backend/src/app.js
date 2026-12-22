import { allowedOrigins } from "./config/environment.js";
import { fileURLToPath } from "node:url";
import { authLimit } from "./middleware/limits.js";
import express from "express";
import cors from "cors";
import authRoutes from "./routes/auth.routes.js";
import aiRoutes from "./routes/ai.routes.js";
import chatRoutes from "./routes/chat.routes.js";
import historyRoutes from "./routes/history.routes.js";
import errorMiddleware from "./middleware/error.middleware.js";

const app = express();

// --- Global middleware ---
app.use(cors({ origin: allowedOrigins(process.env) }));
app.use(express.json()); // parse JSON request bodies
app.use(express.static(fileURLToPath(new URL("../../frontend/", import.meta.url))));

// --- Public route ---
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "AI CODING INSTRUCTOR API is running",
  });
});

// --- Feature routes ---
app.use("/api/auth", authLimit, authRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/history", historyRoutes);

// --- Unknown routes ---
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
  });
});

// --- Centralized error handler (must be last) ---
app.use(errorMiddleware);

export default app;
