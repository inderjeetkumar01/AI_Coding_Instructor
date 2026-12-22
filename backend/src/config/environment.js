export function validateEnvironment(env) {
  const required = ["MONGODB_URI", "GEMINI_API_KEY", "JWT_SECRET"];
  const missing = required.filter(key => !env[key]?.trim());
  if (missing.length) throw new Error("Missing configuration: " + missing.join(", "));
  if (env.JWT_SECRET.trim().length < 32) {
    throw new Error("JWT_SECRET must contain at least 32 characters.");
  }
}

export function allowedOrigins(env) {
  if (env.CORS_ORIGINS?.trim()) {
    return env.CORS_ORIGINS.split(",").map(origin => origin.trim()).filter(Boolean);
  }
  return env.NODE_ENV === "production" ? [] : ["http://localhost:3000", "http://127.0.0.1:3000"];
}
