import express, { type ErrorRequestHandler } from "express";

import helmet from "helmet";
import cookieParser from "cookie-parser";
import { sql } from "drizzle-orm";

import { db } from "./db/index.js";
import authRouter from "./modules/auth/auth.routes.js";

const app = express();

// Basic security configuration
app.disable("x-powered-by");
app.use(helmet());

// Parse incoming requests
app.use(express.json({ limit: "10kb" }));
app.use(cookieParser());

// Basic API health check
app.get("/api/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "SmartStock API is running!",
  });
});

// PostgreSQL health check
app.get("/api/health/db", async (_req, res) => {
  try {
    await db.execute(sql`SELECT 1`);

    res.status(200).json({
      success: true,
      message: "PostgreSQL connection successful!",
      database: "smartstock",
    });
  } catch (error) {
    console.error("Database health check failed:", error);

    res.status(500).json({
      success: false,
      message: "Database connection failed",
    });
  }
});

// Authentication routes
app.use("/api/auth", authRouter);

// Central error handler
const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  console.error("Unhandled API error:", error);

  res.status(500).json({
    success: false,
    message: "Internal server error",
  });
};

app.use(errorHandler);

export default app;
