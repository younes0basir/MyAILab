const cors = require("cors");
const express = require("express");

const { clientUrl } = require("./config/env");
const { authRouter } = require("./routes/auth");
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

  app.use((_req, res) => {
    res.status(404).json({ error: "Not found" });
  });

  app.use((err, _req, res, _next) => {
    console.error(err);
    res.status(500).json({ error: "Something went wrong" });
  });

  return app;
}

module.exports = { createApp };
