const { loadedEnvFiles } = require("./loadEnv");

const { createApp } = require("./app");
const env = require("./config/env");
const { ensureSchema } = require("./lib/ensureSchema");
const { logStartup } = require("./lib/startupBanner");
const { logResolvedAgentModelsAtStartup } = require("./services/ai/models/nimChatCatalog");

const app = createApp();

app.listen(env.port, () => {
  logStartup({ port: env.port, env, loadedEnvFiles });
});

ensureSchema()
  .then(() => logResolvedAgentModelsAtStartup())
  .catch((err) => {
    console.error("Startup initialization failed:", err);
  });
