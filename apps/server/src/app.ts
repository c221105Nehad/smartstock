import express from "express";

const app = express();

app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "SmartStock API is running!",
    application: "SmartStock",
    environment: process.env.NODE_ENV ?? "development",
  });
});

export default app;