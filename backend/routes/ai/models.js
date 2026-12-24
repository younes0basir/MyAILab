const { Router } = require("express");

const { asyncRoute } = require("../../middleware/asyncRoute");
const { CLOUDINARY_FLUX_FLASH } = require("../../providers/cloudinary-image/flux-2-flash");
const {
  listActiveModelsByType,
  defaultImageModels,
  defaultCloudinaryFluxFlashModel,
  defaultVideoModels,
} = require("../../services/ai/models/modelRepository");
const {
  buildChatModelsFromNvidiaApi,
  getAgentModelBindings,
} = require("../../services/ai/models/modelSelector");

const modelsRouter = Router();

function serializeModel(row) {
  return {
    id: row.id,
    modelKey: row.model_key,
    displayName: row.display_name,
    generationType: row.generation_type,
    creditCost: row.credit_cost,
    configuration: row.configuration,
    provider: {
      code: row.provider_code,
      name: row.provider_name,
    },
  };
}

modelsRouter.get(
  "/",
  asyncRoute(async (req, res) => {
    const type = typeof req.query.type === "string" ? req.query.type.toUpperCase() : "IMAGE";
    if (!["IMAGE", "CHAT", "VIDEO", "CODE"].includes(type)) {
      res.status(400).json({ error: "Invalid model type." });
      return;
    }

    if (type === "CHAT") {
      const rows = await buildChatModelsFromNvidiaApi();
      res.json({
        models: rows.map(serializeModel),
        source: "nvidia_get_v1_models",
      });
      return;
    }

    let rows = await listActiveModelsByType(type);
    if (rows.length === 0 && type === "IMAGE") {
      rows = defaultImageModels();
    }
    if (rows.length === 0 && type === "VIDEO") {
      rows = defaultVideoModels();
    }

    if (type === "IMAGE") {
      if (!rows.some((row) => row.model_key === CLOUDINARY_FLUX_FLASH.modelKey)) {
        rows.unshift(defaultCloudinaryFluxFlashModel());
      }
      rows.sort((a, b) => (b.model_key === CLOUDINARY_FLUX_FLASH.modelKey) - (a.model_key === CLOUDINARY_FLUX_FLASH.modelKey));
    }

    res.json({ models: rows.map(serializeModel) });
  }),
);

modelsRouter.get(
  "/agent-bindings",
  asyncRoute(async (_req, res) => {
    const bindings = await getAgentModelBindings();
    res.json({ bindings });
  }),
);

module.exports = { modelsRouter };
