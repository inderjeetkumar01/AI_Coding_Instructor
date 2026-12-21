import mongoose from "mongoose";
import History from "../models/history.model.js";
import { chatWithAssistant } from "../services/gemini.service.js";

// POST /api/chat (protected)
// Send the returned conversationId on follow-ups.
// The coding-only restriction is enforced by the Gemini system instruction,
// not by any frontend keyword filter.
export const chat = async (req, res, next) => {
  try {
    const { message, conversationId } = req.body ?? {};

    if (!message || typeof message !== "string" || message.trim() === "") {
      return res.status(400).json({
        success: false,
        message: "Message is required and must be a non-empty string.",
      });
    }

    if (message.length > 10000) {
      return res.status(400).json({
        success: false,
        message: "Message is too long. Please keep it under 10000 characters.",
      });
    }

    if (conversationId !== undefined && !mongoose.isObjectIdOrHexString(conversationId)) {
      return res.status(400).json({ success: false, message: "Invalid conversation ID." });
    }

    const id = conversationId ?? new mongoose.Types.ObjectId();
    const turns = conversationId
      ? await History.find({ userId: req.userId, conversationId: id })
          .sort({ _id: -1 }).limit(6).select("message response").lean()
      : [];
    const reply = await chatWithAssistant(message.trim(), turns.reverse());

    // Save conversation turn (owner = req.userId from verified JWT).
    await History.create({
      userId: req.userId,
      conversationId: id,
      message: message.trim(),
      response: reply,
    });

    return res.status(200).json({
      success: true,
      data: {
        response: reply,
        conversationId: id,
      },
    });
  } catch (error) {
    next(error);
  }
};
