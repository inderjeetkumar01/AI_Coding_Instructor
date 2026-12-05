import express from "express";
import { chat } from "../controllers/chat.controller.js";
import authMiddleware from "../middleware/auth.middleware.js";

const router = express.Router();

// JWT required
router.post("/", authMiddleware, chat);

export default router;
