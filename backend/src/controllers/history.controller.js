import History from "../models/history.model.js";

// GET /api/history (protected) — returns ONLY the logged-in user's history.
export const getHistory = async (req, res, next) => {
  try {
    const history = await History.find({ userId: req.userId }).sort({
      createdAt: -1,
    });

    return res.status(200).json({
      success: true,
      data: history,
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
