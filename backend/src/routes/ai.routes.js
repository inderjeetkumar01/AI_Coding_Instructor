import { aiLimit } from "../middleware/limits.js";
import express from "express";
import { analyze } from "../controllers/ai.controller.js";
import authMiddleware from "../middleware/auth.middleware.js";

const router = express.Router();

// JWT required
router.post("/", authMiddleware, aiLimit, analyze);

export default router;
