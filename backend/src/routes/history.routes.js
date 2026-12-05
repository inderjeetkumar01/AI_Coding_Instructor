import express from "express";
import { getHistory, deleteHistory } from "../controllers/history.controller.js";
import authMiddleware from "../middleware/auth.middleware.js";

const router = express.Router();

// JWT required on both routes
router.get("/", authMiddleware, getHistory);
router.delete("/:id", authMiddleware, deleteHistory);

export default router;
