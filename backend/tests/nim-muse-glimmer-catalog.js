// node backend/tests/nim-muse-glimmer-catalog.js
const assert = require("node:assert/strict");
const {
  isMuseGlimmer,
  isNativeToolCallingModel,
  completionOptionsForModel,
  MUSE_GLIMMER_30B,
} = require("../services/ai/models/nimModelPresets");

const key = MUSE_GLIMMER_30B;

assert.equal(isMuseGlimmer(key), true);
assert.equal(isNativeToolCallingModel(key), true);
assert.equal(isNativeToolCallingModel("nvidia/foo"), false);

const preset = completionOptionsForModel(key);
assert.equal(preset.maxTokens, 8192);
assert.equal(preset.temperature, 0.95);
assert.equal(preset.topP, 1);
assert.equal(preset.thinking, true);

console.log("ok muse-glimmer catalog presets");
