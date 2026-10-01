const cors = require("cors");
const express = require("express");

const { clientUrl } = require("./config/env");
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

  app.use((_req, res) => {
    res.status(404).json({ error: "Not found" });
  });

  return app;
}

module.exports = { createApp };
