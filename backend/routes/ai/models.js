const { Router } = require("express");

const { asyncRoute } = require("../../middleware/asyncRoute");
const {
  listActiveModelsByType,
  defaultImageModels,
  defaultVideoModels,
} = require("../../services/ai/models/modelRepository");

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

    let rows = await listActiveModelsByType(type);
    if (rows.length === 0 && type === "IMAGE") {
      rows = defaultImageModels();
    }
    if (rows.length === 0 && type === "VIDEO") {
      rows = defaultVideoModels();
    }

    res.json({ models: rows.map(serializeModel) });
  }),
);

module.exports = { modelsRouter };
