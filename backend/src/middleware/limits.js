import { rateLimit } from "express-rate-limit";

const options = {
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { success: false, message: "Too many requests. Please try again later." },
};

export const authLimit = rateLimit({
  ...options,
  windowMs: 15 * 60_000,
  limit: 20,
});

export const aiLimit = rateLimit({
  ...options,
  windowMs: 60_000,
  limit: 10,
  keyGenerator: (req) => req.userId,
});
