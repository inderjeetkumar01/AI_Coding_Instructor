import mongoose from "mongoose";

const historySchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    language: {
      type: String,
      enum: ["javascript", "java", "python"],
    },
    code: {
      type: String,
    },
    operation: {
      type: String,
      enum: ["explain", "debug", "improve"],
    },
    // Conversational chat message (used by POST /api/chat).
    // Old /api/ai records use language/code/operation instead.
    message: {
      type: String,
      default: "",
    },
    response: {
      type: String,
      required: true,
    },
  },
  { timestamps: true }
);

const History = mongoose.model("History", historySchema);

export default History;
