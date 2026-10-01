const cors = require("cors");
const express = require("express");

const { clientUrl } = require("./config/env");
const { HttpError } = require("./lib/errors");
const { authRouter } = require("./routes/auth");
const { aiRouter } = require("./routes/ai");
const { healthRouter } = require("./routes/health");

function createApp() {
  const app = express();

  app.use(
    cors({
      origin: clientUrl || true,
      credentials: Boolean(clientUrl),
    }),
  );
  app.use(express.json());

  app.use("/api/health", healthRouter);
  app.use("/api/auth", authRouter);
  app.use("/api/ai", aiRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: "Not found" });
  });

  app.use((err, _req, res, _next) => {
    if (err instanceof HttpError) {
      res.status(err.status).json({ error: err.message, code: err.code });
      return;
    }
    if (err && typeof err === "object" && err.code === "23503") {
      res.status(400).json({
        error: "Invalid reference for this generation.",
        code: "INVALID_REFERENCE",
      });
      return;
    }
    console.error(err);
    res.status(500).json({ error: "Something went wrong" });
  });

  return app;
}

module.exports = { createApp };
