const path = require("path");
const dotenv = require("dotenv");

const root = __dirname;

/** @type {{ file: string; count: number }[]} */
const loadedEnvFiles = [];

function loadFile(filename) {
  const result = dotenv.config({
    path: path.join(root, filename),
    quiet: true,
  });
  const count = result.parsed ? Object.keys(result.parsed).length : 0;
  if (count > 0) {
    loadedEnvFiles.push({ file: filename, count });
  }
}

loadFile(".env.local");
loadFile(".env");

module.exports = { loadedEnvFiles };
