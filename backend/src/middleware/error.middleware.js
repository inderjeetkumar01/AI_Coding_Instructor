// Centralized error handler. Must be registered AFTER all routes in app.js.
const errorMiddleware = (err, req, res, next) => {
  console.error("Error:", err.message);

  // Mongoose: invalid ObjectId (e.g. DELETE /api/history/abc)
  if (err.name === "CastError") {
    return res.status(400).json({
      success: false,
      message: "Invalid ID format.",
    });
  }

  // Mongoose: duplicate key (e.g. email already registered)
  if (err.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "Duplicate value. This email is already registered.",
    });
  }

  // Mongoose: schema validation error
  if (err.name === "ValidationError") {
    const messages = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({
      success: false,
      message: messages.join(", "),
    });
  }

  const statusCode = err.statusCode || 500;

  if (statusCode === 504) {
    return res.status(504).json({ success: false, message: "The AI service took too long. Please retry." });
  }

  if (statusCode === 502) {
    return res.status(502).json({
      success: false,
      message: "The AI service couldn't respond. Please try again in a moment.",
    });
  }

  return res.status(statusCode).json({
    success: false,
    // Never leak secrets or stack traces to the client.
    message: statusCode >= 500 ? "Something went wrong. Please try again." : "Invalid request.",
  });
};

export default errorMiddleware;
