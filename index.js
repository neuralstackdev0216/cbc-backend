
import "dotenv/config";
import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import helmet from "helmet";

import productRouter from "./routes/productRouter.js";
import userRouter from "./routes/userRoute.js";
import orderRouter from "./routes/orderRoute.js";
import reviewRouter from "./routes/reviewRoute.js";
import { authenticate } from "./middleware/auth.js";

const app = express();

const isProduction =
  process.env.NODE_ENV === "production";

if (isProduction) {
  app.set("trust proxy", 1);
}

// ======================================
// ENVIRONMENT VALIDATION
// ======================================

const requiredEnvVariables = [
  "SECRET_KEY",
  "MONGODB_URL"
];

if (isProduction) {
  requiredEnvVariables.push("FRONTEND_URL");
}

const missingVariables = requiredEnvVariables.filter(
  (variable) => !process.env[variable]?.trim()
);

if (missingVariables.length > 0) {
  throw new Error(
    `Missing environment variables: ${missingVariables.join(", ")}`
  );
}

// ======================================
// SECURITY
// ======================================

app.disable("x-powered-by");

app.use(helmet());

// ======================================
// CORS CONFIGURATION
// ======================================

const allowedOrigins = [
  ...(!isProduction
    ? ["http://localhost:5173"]
    : []),

  process.env.FRONTEND_URL
]
  .filter(Boolean)
  .map((origin) => origin.trim().replace(/\/+$/, ""));

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      const error = new Error("Origin not allowed");
      error.code = "CORS_NOT_ALLOWED";

      return callback(error);
    }
  })
);

// ======================================
// HEALTH CHECK
// ======================================

app.get("/api/health", (req, res) => {
  const databaseConnected =
    mongoose.connection.readyState === 1;

  return res.status(databaseConnected ? 200 : 503).json({
    status: databaseConnected ? "ok" : "unavailable",
    database: databaseConnected
      ? "connected"
      : "disconnected"
  });
});

// ======================================
// REQUEST MIDDLEWARE
// ======================================

app.use(express.json({ limit: "1mb" }));

app.use(authenticate);

// ======================================
// API ROUTES
// ======================================

app.use("/api/products", productRouter);
app.use("/api/users", userRouter);
app.use("/api/orders", orderRouter);
app.use("/api/reviews", reviewRouter);
// ======================================
// NOT FOUND HANDLER
// ======================================

app.use((req, res) => {
  return res.status(404).json({
    message: "API endpoint not found"
  });
});

// ======================================
// GLOBAL ERROR HANDLER
// ======================================

app.use((error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  if (error.code === "CORS_NOT_ALLOWED") {
    return res.status(403).json({
      message: "Origin not allowed"
    });
  }

  if (error.type === "entity.parse.failed") {
    return res.status(400).json({
      message: "Invalid JSON request body"
    });
  }

  if (error.type === "entity.too.large") {
    return res.status(413).json({
      message: "Request body is too large"
    });
  }

  console.error("API error:", error.message);

  return res.status(500).json({
    message: "Internal server error"
  });
});

// ======================================
// SERVER CONFIGURATION
// ======================================

const port = Number(process.env.PORT || 5000);

if (
  !Number.isInteger(port) ||
  port < 1 ||
  port > 65535
) {
  throw new Error("Invalid server port");
}

let server;
let shuttingDown = false;

// ======================================
// START SERVER
// ======================================

async function startServer() {
  try {
    await mongoose.connect(
      process.env.MONGODB_URL,
      {
        serverSelectionTimeoutMS: 10000
      }
    );

    console.log("Connected to MongoDB");

    server = app.listen(port, "0.0.0.0", () => {
      console.log(`Server running on port ${port}`);

      console.log(
        `Environment: ${process.env.NODE_ENV || "development"}`
      );
    });

    server.on("error", async (error) => {
      console.error("Server error:", error.message);
      await shutdown(1);
    });

  } catch (error) {
    console.error(
      "Server startup failed:",
      error.message
    );

    process.exitCode = 1;
  }
}

// ======================================
// GRACEFUL SHUTDOWN
// ======================================

async function shutdown(exitCode = 0) {
  if (shuttingDown) return;

  shuttingDown = true;

  console.log("Shutting down server...");

  const forceShutdown = setTimeout(() => {
    process.exit(1);
  }, 10000);

  forceShutdown.unref();

  try {
    if (server?.listening) {
      await new Promise((resolve, reject) => {
        server.close((error) => {
          if (error) {
            reject(error);
          } else {
            resolve();
          }
        });
      });
    }

    await mongoose.disconnect();

    console.log("MongoDB connection closed");

    process.exitCode = exitCode;

  } catch (error) {
    console.error("Shutdown error:", error.message);
    process.exitCode = 1;

  } finally {
    clearTimeout(forceShutdown);
  }
}

process.on("SIGTERM", () => shutdown());
process.on("SIGINT", () => shutdown());

startServer();
