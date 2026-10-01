const { nvidia } = require("../../../config/env");
const { HttpError } = require("../../../lib/errors");

/**
 * OpenAI-compatible chat orchestrator (integrate.api.nvidia.com).
 * Used for multi-model chat routing; image models use visual NIM adapters instead.
 */
async function listOrchestratorModels() {
  if (!nvidia.orchestrator.apiKey) {
    throw new HttpError(
      503,
      "NVIDIA orchestrator API key is not configured. Set Nvidia_API_base in backend/.env.local.",
      "NVIDIA_ORCHESTRATOR_NOT_CONFIGURED",
    );
  }

  const response = await fetch(`${nvidia.orchestrator.chatBaseUrl}/models`, {
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${nvidia.orchestrator.apiKey}`,
    },
  });

  const text = await response.text();
  if (!response.ok) {
    throw new HttpError(response.status, text || "Failed to list orchestrator models.");
  }

  return JSON.parse(text);
}

module.exports = { listOrchestratorModels };
