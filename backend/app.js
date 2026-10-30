const cors = require("cors");
const express = require("express");

const { clientUrls } = require("./config/env");
const { HttpError } = require("./lib/errors");
const { accountRouter } = require("./routes/account");
const { authRouter } = require("./routes/auth");
const { conversationsRouter } = require("./routes/conversations");
const { aiRouter } = require("./routes/ai");
const { healthRouter } = require("./routes/health");

function isVercelFrontend(hostname) {
  const host = hostname.toLowerCase();
  if (host === "myailab.vercel.app") return true;
  return /^myailab-[a-z0-9-]+-younes0basirs-projects\.vercel\.app$/.test(host);
}

function isAllowedClientOrigin(origin) {
  if (!origin) return true;
  if (clientUrls.includes(origin)) return true;
  try {
    const url = new URL(origin);
    return url.protocol === "https:" && isVercelFrontend(url.hostname);
  } catch {
    return false;
  }
}

function createApp() {
  const app = express();

  app.use(
    cors({
      origin(origin, callback) {
        if (clientUrls.length === 0 || isAllowedClientOrigin(origin)) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      credentials: clientUrls.length > 0,
    }),
  );
  app.use(express.json({ limit: "12mb" }));

  app.use("/api/health", healthRouter);
  app.use("/api/auth", authRouter);
  app.use("/api/account", accountRouter);
  app.use("/api/conversations", conversationsRouter);
  app.use("/api/ai", aiRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: "Not found" });
  });

  app.use((err, _req, res, _next) => {
    if (err instanceof HttpError) {
      res.status(err.status).json({ error: err.message, code: err.code });
      return;
    }
    if (err && typeof err === "object" && err.type === "entity.too.large") {
      res.status(413).json({ error: "Generated image is too large.", code: "PAYLOAD_TOO_LARGE" });
      return;
    }
    if (err && typeof err === "object" && err.type === "entity.parse.failed") {
      res.status(400).json({ error: "Invalid JSON body.", code: "INVALID_JSON" });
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
