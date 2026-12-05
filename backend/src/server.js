import dotenv from "dotenv";
import app from "./app.js";
import connectDB from "./config/db.js";

// Load .env first so process.env is ready for everything below.
dotenv.config();

const PORT = process.env.PORT || 8000;

const startServer = async () => {
  try {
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
