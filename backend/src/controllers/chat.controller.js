import History from "../models/history.model.js";
import { chatWithAssistant } from "../services/gemini.service.js";

// POST /api/chat (protected)
// Body: { message: "user's complete message" }
// The coding-only restriction is enforced by the Gemini system instruction,
// not by any frontend keyword filter.
export const chat = async (req, res, next) => {
  try {
    const { message } = req.body;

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

    const reply = await chatWithAssistant(message.trim());

    // Save conversation turn (owner = req.userId from verified JWT).
    await History.create({
      userId: req.userId,
      message: message.trim(),
      response: reply,
    });

    return res.status(200).json({
      success: true,
      data: {
        response: reply,
      },
    });
  } catch (error) {
    next(error);
  }
};
