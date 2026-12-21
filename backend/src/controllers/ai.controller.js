import History from "../models/history.model.js";
import { analyzeCode } from "../services/gemini.service.js";

const ALLOWED_LANGUAGES = ["javascript", "java", "python"];
const ALLOWED_OPERATIONS = ["explain", "debug", "improve"];

// POST /api/ai (protected)
// NOTE: user-submitted code is only SENT to Gemini for analysis.
// It is NEVER executed (no eval, no child_process, no compiler).
export const analyze = async (req, res, next) => {
  try {
    const { language, code, operation } = req.body ?? {};

    // --- Validation (before calling Gemini) ---
    if (!language || !code || !operation) {
      return res.status(400).json({
        success: false,
        message: "Language, code and operation are required.",
      });
    }

    if (!ALLOWED_LANGUAGES.includes(language)) {
      return res.status(400).json({
        success: false,
        message: "Language must be one of: javascript, java, python.",
      });
    }

    if (!ALLOWED_OPERATIONS.includes(operation)) {
      return res.status(400).json({
        success: false,
        message: "Operation must be one of: explain, debug, improve.",
      });
    }

    if (typeof code !== "string" || code.trim() === "") {
      return res.status(400).json({
        success: false,
        message: "Code must be a non-empty string.",
      });
    }

    // --- Call Gemini ---
    const aiResponse = await analyzeCode(language, code, operation);

    // --- Save history (owner = req.userId from verified JWT, never from client) ---
    await History.create({
      userId: req.userId,
      language,
      code,
      operation,
      response: aiResponse,
    });

    return res.status(200).json({
      success: true,
      data: {
        operation,
        language,
        response: aiResponse,
      },
    });
  } catch (error) {
    next(error);
  }
};
