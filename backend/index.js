const { loadedEnvFiles } = require("./loadEnv");

const { createApp } = require("./app");
const env = require("./config/env");
const { logStartup } = require("./lib/startupBanner");

const app = createApp();

app.listen(env.port, () => {
  logStartup({ port: env.port, env, loadedEnvFiles });
});
