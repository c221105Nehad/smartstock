import app from "./app.js";
import { env } from "./config/env.js";

const PORT = env.PORT;

const server = app.listen(PORT, () => {
  console.log(`SmartStock API running at http://localhost:${PORT}`);
});

// Graceful shutdown
function shutdown() {
  console.log("Shutting down SmartStock API...");

  server.close(() => {
    console.log("SmartStock API stopped.");
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
