const MUSE_GLIMMER_30B = "meta/muse-glimmer-30b";

/**
 * @param {string} modelKey
 */
function isMuseGlimmer(modelKey) {
  return typeof modelKey === "string" && /meta\/muse-glimmer(-30b)?$/i.test(modelKey.trim());
}

/**
 * Models that use OpenAI-style tools on chat/completions (studio tool bridge).
 * @param {string} modelKey
 */
function isNativeToolCallingModel(modelKey) {
  return isMuseGlimmer(modelKey);
}

/**
 * @param {string} modelKey
 * @returns {{
 *   maxTokens: number,
 *   temperature: number,
 *   topP: number,
 *   reasoningEffort?: string,
 *   thinking: boolean,
 *   includeThinkingKwargs: boolean,
 * }}
 */
function completionOptionsForModel(modelKey) {
  if (isMuseGlimmer(modelKey)) {
    return {
      maxTokens: 8192,
      temperature: 0.95,
      topP: 1,
      reasoningEffort: "medium",
      thinking: true,
      includeThinkingKwargs: false,
    };
  }
  return {
    maxTokens: 4096,
    temperature: 0.7,
    topP: undefined,
    thinking: false,
    includeThinkingKwargs: true,
  };
}

/**
 * @param {string} modelKey
 */
function modelCatalogBlurb(modelKey) {
  if (isMuseGlimmer(modelKey)) {
    return "Multimodal agent: 131K context, reasoning trace, native tool-calling (image/video tools in chat).";
  }
  return "Conversation via NVIDIA integrate.";
}

module.exports = {
  MUSE_GLIMMER_30B,
  isMuseGlimmer,
  isNativeToolCallingModel,
  completionOptionsForModel,
  modelCatalogBlurb,
};
