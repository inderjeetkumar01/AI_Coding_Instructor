import mongoose from "mongoose";
import History from "../models/history.model.js";

// GET /api/history (protected) — returns ONLY the logged-in user's history.
export const getHistory = async (req, res, next) => {
  try {
    const { before, conversationId, group } = req.query;
    const filter = { userId: req.userId };
    if (conversationId !== undefined) {
      if (!mongoose.isObjectIdOrHexString(conversationId)) {
        return res.status(400).json({ success: false, message: "Invalid conversation ID." });
      }
      filter.conversationId = conversationId;
    }
    if (before !== undefined) {
      if (!mongoose.isObjectIdOrHexString(before)) {
        return res.status(400).json({ success: false, message: "Invalid history cursor." });
      }
      filter._id = { $lt: before };
    }
    const pageSize = 20;
    const rows = group === "conversation" && !conversationId
      ? await conversationList(req.userId, before, pageSize + 1)
      : await History.find(filter).sort({ _id: -1 }).limit(pageSize + 1).lean();
    const data = rows.slice(0, pageSize);
    return res.json({
      success: true,
      data,
      nextCursor: rows.length > pageSize ? data.at(-1)._id : null,
    });
  } catch (error) {
    next(error);
  }
};

// DELETE /api/history/:id (protected) — user can delete ONLY their own record.
export const deleteHistory = async (req, res, next) => {
  try {
    const { id } = req.params;

    // Ownership check: _id AND userId must both match.
    const deleted = await History.findOneAndDelete({
      _id: id,
      userId: req.userId,
    });

    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: "History not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "History deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};

// Group before applying the cursor so older replies never repeat a thread.
// Legacy answers without a conversation ID remain separate.
function conversationList(userId, before, limit) {
  const pipeline = [
    { $match: { userId: new mongoose.Types.ObjectId(userId) } },
    { $sort: { _id: -1 } },
    { $group: {
      _id: { $ifNull: ["$conversationId", "$_id"] },
      latest: { $first: "$$ROOT" },
      title: { $last: "$message" },
    } },
    { $replaceWith: { $mergeObjects: ["$latest", { title: "$title" }] } },
  ];
  if (before) pipeline.push({ $match: { _id: { $lt: new mongoose.Types.ObjectId(before) } } });
  return History.aggregate(pipeline).sort({ _id: -1 }).limit(limit);
}
