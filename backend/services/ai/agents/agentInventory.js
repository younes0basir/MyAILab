/**
 * Agent inventory for the Agent Studio.
 *
 * This module returns a STATIC, code-grounded description of the agents that
 * actually exist in this backend. It does NOT invent agents, capabilities,
 * statuses, or relationships. Live runtime status is not tracked anywhere in
 * the current backend, so every agent is reported with `status: "unknown"` and
 * `runtime: "active"` (actually invoked) or `runtime: "configured"` (a model
 * role binding exists in nimChatCatalog.js but no code path invokes it yet).
 *
 * Sources of truth used here:
 *  - backend/services/ai/orchestrator/router.js        (router agent)
 *  - backend/services/ai/generations/chatGenerationService.js (chat/image/video agents)
 *  - backend/services/ai/models/nimChatCatalog.js      (AGENT_ROLES + model bindings)
 *  - backend/services/ai/models/modelRepository.js     (IMAGE/VIDEO model registry)
 *  - backend/config/nvidia.js, agnes.js, puter.js       (provider/model definitions)
 *  - GET /api/ai/models/agent-bindings                  (resolved role -> model map)
 */

const {
  FLUX_KLEIN_4B,
  FLUX_3_IMAGE_KLEIN,
  QWEN_IMAGE,
  QWEN_IMAGE_EDIT_NVPCB,
  STABLE_DIFFUSION_35_LARGE,
} = require("../../../config/nvidia");
const { AGNES_VIDEO_25 } = require("../../../config/agnes");
const { PUTER_IMAGE } = require("../../../config/puter");
const { CLOUDINARY_FLUX_FLASH } = require("../../../providers/cloudinary-image/flux-2-flash");
const { listActiveModelsByType, defaultImageModels, defaultVideoModels } = require("../models/modelRepository");
const { getAgentModelBindings } = require("../models/modelSelector");
const { NEMOTRON_OMNI } = require("./omniMedia");

/** @typedef {'router' | 'chat' | 'image' | 'video' | 'planner' | 'code' | 'synthesis' | 'context'} AgentId */

/**
 * Agents that are actually invoked by a runtime code path.
 * @type {Array<{ id: AgentId, name: string, type: string, description: string, capabilities: string[], children: string[] }>}
 */
const RUNTIME_AGENTS = [
  {
    id: "router",
    name: "Intelligent Router",
    type: "router",
    description:
      "Classifies each user turn in Chat mode and routes it to a single agent: chat, image, or video. Runs inside POST /api/ai/generations/chat.",
    capabilities: ["intent-classification", "routing"],
    children: ["chat", "image", "video"],
  },
  {
    id: "chat",
    name: "Chat Agent",
    type: "chat",
    description:
      "Handles explanations, writing, reasoning, and conversation. Streams chat completions from the NVIDIA integrate orchestrator. Image and speech attachments are answered by the Nemotron Omni sub-agent.",
    capabilities: ["conversation", "explanation", "writing", "reasoning"],
    children: [NEMOTRON_OMNI.id],
  },
  {
    id: "image",
    name: "Image Agent",
    type: "image",
    description:
      "Generates still images with Cloudinary FLUX.2 Flash by default. Selected NVIDIA NIM models or a Puter browser image are also supported.",
    capabilities: ["text-to-image", "image-to-image", "image-storage"],
    children: ["nim-qwen-image-edit-nvpcb"],
  },
  {
    id: "video",
    name: "Video Agent",
    type: "video",
    description:
      "Generates short video clips. Delegates to the video generation service, which calls Agnes Video 2.5 Flash (720P, 4-12s).",
    capabilities: ["text-to-video", "video-storage"],
    children: [],
  },
];

/**
 * Model roles configured in nimChatCatalog.js (AGENT_ROLES) but NOT invoked by
 * any runtime code path yet (Master Orchestrator / Planner / Executor /
 * Synthesizer are M3 work and not implemented). Reported honestly as
 * `runtime: "configured"`.
 * @type {Array<{ id: AgentId, name: string, type: string, description: string, capabilities: string[] }>}
 */
/**
 * Perception sub-agent invoked by the Chat agent when a turn includes an image or speech file.
 * @type {Array<{ id: string, name: string, type: string, description: string, capabilities: string[], modelKey: string }>}
 */
const CHAT_NIM_SUB_AGENTS = [
  {
    id: NEMOTRON_OMNI.id,
    name: "Nemotron 3 Nano Omni",
    type: "perception",
    description:
      "Understands images and speech. Streams nvidia/nemotron-3-nano-omni-30b-a3b-reasoning with max_tokens 65536, reasoning_budget 16384, temperature 0.6, and top_p 0.95.",
    capabilities: ["image-understanding", "speech-understanding", "transcription"],
    modelKey: NEMOTRON_OMNI.modelKey,
  },
];

const IMAGE_NIM_SUB_AGENTS = [
  {
    id: "nim-qwen-image-edit-nvpcb",
    name: "Qwen Image Edit (NVPCB OVSL2SL)",
    type: "image-edit",
    description:
      "NVIDIA NIM sub-agent: Omniverse synthetic PCB solder-light crops → photographic NVPCB inspection-station style. Requires a source PNG/JPEG; uses the model's fixed training prompt on the wire.",
    capabilities: ["image-to-image", "pcb-style-transfer", "synthetic-to-real"],
    modelKey: QWEN_IMAGE_EDIT_NVPCB.modelKey,
  },
];

const CONFIGURED_ROLES = [
  {
    id: "planner",
    name: "Planner (configured, not invoked)",
    type: "planner",
    description:
      "A model role binding exists (nimChatCatalog.js), but no Planner code path is implemented yet (ROADMAP M3). Not invoked at runtime.",
    capabilities: [],
  },
  {
    id: "code",
    name: "Code Agent (configured, not invoked)",
    type: "code",
    description:
      "A model role binding exists (nimChatCatalog.js), but no Code agent code path is implemented yet (ROADMAP M2/M3). Not invoked at runtime.",
    capabilities: [],
  },
  {
    id: "synthesis",
    name: "Synthesizer (configured, not invoked)",
    type: "synthesis",
    description:
      "A model role binding exists (nimChatCatalog.js), but no Synthesizer code path is implemented yet (ROADMAP M3). Not invoked at runtime.",
    capabilities: [],
  },
  {
    id: "context",
    name: "Context Manager (configured, not invoked)",
    type: "context",
    description:
      "A model role binding exists (nimChatCatalog.js), but no Context Manager code path is implemented yet. Not invoked at runtime.",
    capabilities: [],
  },
];

/** @type {Array<{ id: string, name: string, type: string, description: string, providerCode: string, models: Array<{ modelKey: string, displayName: string, generationType: string }> }>} */
const SERVICES = [
  {
    id: "service-cloudinary",
    name: CLOUDINARY_FLUX_FLASH.providerName,
    type: "provider",
    description: "Generates images with FLUX.2 Flash using the shared monthly image allowance.",
    providerCode: CLOUDINARY_FLUX_FLASH.providerCode,
    models: [{
      modelKey: CLOUDINARY_FLUX_FLASH.modelKey,
      displayName: CLOUDINARY_FLUX_FLASH.displayName,
      generationType: "IMAGE",
    }],
  },
  {
    id: "service-nvidia-nim",
    name: "NVIDIA NIM",
    type: "provider",
    description:
      "Hosts image models (FLUX.2 Klein 4B, FLUX.3 Image Klein, Qwen-Image, Qwen Image Edit NVPCB, Stable Diffusion 3.5 Large) on the direct visual API, and chat models plus Nemotron 3 Nano Omni on the integrate orchestrator.",
    providerCode: "NVIDIA_NIM",
    models: [
      {
        modelKey: FLUX_KLEIN_4B.modelKey,
        displayName: FLUX_KLEIN_4B.displayName,
        generationType: "IMAGE",
      },
      {
        modelKey: FLUX_3_IMAGE_KLEIN.modelKey,
        displayName: FLUX_3_IMAGE_KLEIN.displayName,
        generationType: "IMAGE",
      },
      {
        modelKey: QWEN_IMAGE.modelKey,
        displayName: QWEN_IMAGE.displayName,
        generationType: "IMAGE",
      },
      {
        modelKey: QWEN_IMAGE_EDIT_NVPCB.modelKey,
        displayName: QWEN_IMAGE_EDIT_NVPCB.displayName,
        generationType: "IMAGE",
      },
      {
        modelKey: STABLE_DIFFUSION_35_LARGE.modelKey,
        displayName: STABLE_DIFFUSION_35_LARGE.displayName,
        generationType: "IMAGE",
      },
      {
        modelKey: NEMOTRON_OMNI.modelKey,
        displayName: NEMOTRON_OMNI.displayName,
        generationType: "CHAT",
      },
    ],
  },
  {
    id: "service-agnes",
    name: "Agnes AI",
    type: "provider",
    description: "Hosts the Agnes Video 2.5 Flash model (720P, 4-12s).",
    providerCode: "AGNES",
    models: [
      {
        modelKey: AGNES_VIDEO_25.modelKey,
        displayName: AGNES_VIDEO_25.displayName,
        generationType: "VIDEO",
      },
    ],
  },
  {
    id: "service-puter",
    name: "Puter",
    type: "provider",
    description:
      "Browser-side text-to-image. Output is uploaded and stored by the API like other images. Credit cost 0.",
    providerCode: "PUTER",
    models: [
      {
        modelKey: PUTER_IMAGE.modelKey,
        displayName: PUTER_IMAGE.displayName,
        generationType: "IMAGE",
      },
    ],
  },
];

/**
 * Map a runtime agent id to the provider code its backend service calls.
 * @param {AgentId} id
 * @returns {string | null}
 */
function providerForRuntimeAgent(id) {
  if (id === "chat") return "NVIDIA_NIM";
  if (id === "image") return CLOUDINARY_FLUX_FLASH.providerCode;
  if (id === "video") return "AGNES";
  if (id === "router") return "NVIDIA_NIM";
  return null;
}

/**
 * Build the agent inventory from code-grounded constants plus the live
 * agent-bindings map and the model registry. No status is invented.
 * @returns {Promise<{ agents: any[], services: any[], execution: any }>}
 */
async function buildAgentInventory() {
  /** @type {Record<string, string>} */
  let bindings = {};
  try {
    bindings = await getAgentModelBindings();
  } catch {
    // Orchestrator not configured or catalog unavailable; leave model unknown.
    bindings = {};
  }

  let imageRows = [];
  let videoRows = [];
  try {
    imageRows = await listActiveModelsByType("IMAGE");
    if (imageRows.length === 0) imageRows = defaultImageModels();
  } catch {
    imageRows = defaultImageModels();
  }
  try {
    videoRows = await listActiveModelsByType("VIDEO");
    if (videoRows.length === 0) videoRows = defaultVideoModels();
  } catch {
    videoRows = defaultVideoModels();
  }

  /** @param {AgentId} id @returns {string | null} */
  const modelForRole = (id) => (typeof bindings[id] === "string" && bindings[id] ? bindings[id] : null);

  const agents = [
    ...RUNTIME_AGENTS.map((agent) => ({
      id: agent.id,
      name: agent.name,
      type: agent.type,
      description: agent.description,
      parentId: agent.id === "router" ? null : "router",
      capabilities: agent.capabilities,
      provider: providerForRuntimeAgent(agent.id),
      model: agent.id === "image" || agent.id === "video" ? null : modelForRole(agent.id),
      status: "unknown",
      currentTask: null,
      lastActivity: null,
      children: agent.children,
      runtime: "active",
    })),
    ...CHAT_NIM_SUB_AGENTS.map((sub) => ({
      id: sub.id,
      name: sub.name,
      type: sub.type,
      description: sub.description,
      parentId: "chat",
      capabilities: sub.capabilities,
      provider: "NVIDIA_NIM",
      model: sub.modelKey,
      status: "unknown",
      currentTask: null,
      lastActivity: null,
      children: [],
      runtime: "active",
    })),
    ...IMAGE_NIM_SUB_AGENTS.map((sub) => ({
      id: sub.id,
      name: sub.name,
      type: sub.type,
      description: sub.description,
      parentId: "image",
      capabilities: sub.capabilities,
      provider: "NVIDIA_NIM",
      model: sub.modelKey,
      status: "unknown",
      currentTask: null,
      lastActivity: null,
      children: [],
      runtime: "active",
    })),
    ...CONFIGURED_ROLES.map((role) => ({
      id: role.id,
      name: role.name,
      type: role.type,
      description: role.description,
      parentId: null,
      capabilities: role.capabilities,
      provider: "NVIDIA_NIM",
      model: modelForRole(role.id),
      status: "unknown",
      currentTask: null,
      lastActivity: null,
      children: [],
      runtime: "configured",
    })),
  ];

  // Attach concrete model rows to the image/video agents so the inspector can
  // show what the service actually calls.
  const imageAgent = agents.find((a) => a.id === "image");
  if (imageAgent) {
    imageAgent.availableModels = imageRows.map((row) => ({
      modelKey: row.model_key,
      displayName: row.display_name,
      providerCode: row.provider_code,
      creditCost: row.credit_cost,
    }));
    if (!imageAgent.availableModels.some((model) => model.modelKey === CLOUDINARY_FLUX_FLASH.modelKey)) {
      imageAgent.availableModels.unshift({
        modelKey: CLOUDINARY_FLUX_FLASH.modelKey,
        displayName: CLOUDINARY_FLUX_FLASH.displayName,
        providerCode: CLOUDINARY_FLUX_FLASH.providerCode,
        creditCost: CLOUDINARY_FLUX_FLASH.creditCost,
      });
    }
    imageAgent.defaultModelKey = CLOUDINARY_FLUX_FLASH.modelKey;
  }
  const videoAgent = agents.find((a) => a.id === "video");
  if (videoAgent) {
    videoAgent.availableModels = videoRows.map((row) => ({
      modelKey: row.model_key,
      displayName: row.display_name,
      providerCode: row.provider_code,
      creditCost: row.credit_cost,
    }));
    videoAgent.defaultModelKey = AGNES_VIDEO_25.modelKey;
  }

  const services = SERVICES.map((service) => ({
    id: service.id,
    name: service.name,
    type: service.type,
    description: service.description,
    providerCode: service.providerCode,
    models: service.models,
  }));

  // Honest execution summary: the backend does not persist agent runs, does not
  // emit agent lifecycle SSE, and does not track live status. Surfaced so the
  // UI can show a clear "disconnected / no live status" state instead of
  // implying it is live.
  const execution = {
    supported: false,
    liveStatus: false,
    runHistory: false,
    eventStream: false,
    note:
      "Agent runs are not persisted or streamed. The router runs synchronously per chat request; no run id, status, or trace is exposed.",
  };

  return { agents, services, execution };
}

module.exports = { buildAgentInventory };
