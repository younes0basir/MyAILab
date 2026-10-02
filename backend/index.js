const { loadedEnvFiles } = require("./loadEnv");

const { createApp } = require("./app");
const env = require("./config/env");
const { ensureSchema } = require("./lib/ensureSchema");
const { logStartup } = require("./lib/startupBanner");

const app = createApp();

ensureSchema()
  .catch((err) => {
    console.error("Schema ensure failed:", err);
  })
  .finally(() => {
    app.listen(env.port, () => {
      logStartup({ port: env.port, env, loadedEnvFiles });
    });
  });
