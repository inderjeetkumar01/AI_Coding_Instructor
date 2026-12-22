import "dotenv/config";
import { validateEnvironment } from "./config/environment.js";
import app from "./app.js";
import connectDB from "./config/db.js";

const PORT = process.env.PORT || 8000;

const startServer = async () => {
  try {
    validateEnvironment(process.env);
    await connectDB(); // exit if this fails — never pretend success

    app.listen(PORT, () => {
      console.log(`Server is running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Failed to start server:", error.message);
    process.exit(1);
  }
};

startServer();
