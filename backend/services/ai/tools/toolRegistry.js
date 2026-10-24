/** @typedef {'text' | 'textarea' | 'image' | 'number' | 'select'} ToolInputType */

/** @typedef {object} ToolInputField
 * @property {string} key
 * @property {ToolInputType} type
 * @property {string} label
 * @property {boolean} [required]
 * @property {string} [placeholder]
 * @property {string} [hint]
 * @property {Array<{ value: string, label: string }>} [options]
 */

/** @typedef {object} ToolDefinition
 * @property {string} id
 * @property {string} displayName
 * @property {string} description
 * @property {'CHAT' | 'IMAGE' | 'VIDEO' | 'CODE'} generationType
 * @property {string} providerCode
 * @property {'free' | 'partial'} costTier
 * @property {'active' | 'planned'} status
 * @property {ToolInputField[]} inputs
 * @property {string} [category]
 */

/** @type {ToolDefinition[]} */
const TOOL_DEFINITIONS = [
  {
    id: "image.edit.qwen",
    displayName: "Image edit (instruction)",
    description:
      "Deferred: Qwen Image Edit needs a self-hosted NIM (not on ai.api.nvidia.com). Re-enable when NVIDIA_QWEN_IMAGE_EDIT_INFER_URL points at a running container.",
    generationType: "IMAGE",
    providerCode: "NVIDIA_NIM",
    costTier: "partial",
    status: "planned",
    category: "Image",
    inputs: [
      {
        key: "prompt",
        type: "textarea",
        label: "Edit instruction",
        required: true,
        placeholder: "Change the sky to sunset, keep the buildings…",
      },
      {
        key: "sourceImageBase64",
        type: "image",
        label: "Source image",
        required: true,
      },
      {
        key: "steps",
        type: "number",
        label: "Steps",
        hint: "Optional. Default 30.",
      },
      {
        key: "cfgScale",
        type: "number",
        label: "CFG scale",
        hint: "Optional. Default 4.",
      },
    ],
  },
  {
    id: "image.edit.flux_klein",
    displayName: "Multi-reference edit",
    description: "Combine up to eight reference images with a text instruction (FLUX Klein).",
    generationType: "IMAGE",
    providerCode: "NVIDIA_NIM",
    costTier: "partial",
    status: "active",
    category: "Image",
    inputs: [
      { key: "prompt", type: "textarea", label: "Instruction", required: true },
      { key: "sourceImageBase64", type: "image", label: "Primary image", required: true },
      {
        key: "referenceImagesBase64",
        type: "textarea",
        label: "Extra reference images (optional)",
        hint: "Advanced: JSON array of base64 strings. Up to 7 additional refs.",
      },
    ],
  },
  {
    id: "image.edit.kontext",
    displayName: "Inpaint / in-context edit",
    description: "Targeted edits with FLUX.1 Kontext.",
    generationType: "IMAGE",
    providerCode: "NVIDIA_NIM",
    costTier: "partial",
    status: "active",
    category: "Image",
    inputs: [
      { key: "prompt", type: "textarea", label: "Instruction", required: true },
      { key: "sourceImageBase64", type: "image", label: "Source image", required: true },
      {
        key: "aspectRatio",
        type: "select",
        label: "Aspect ratio",
        options: [
          { value: "", label: "Default" },
          { value: "1:1", label: "1:1" },
          { value: "16:9", label: "16:9" },
          { value: "9:16", label: "9:16" },
          { value: "4:3", label: "4:3" },
        ],
      },
    ],
  },
  {
    id: "image.generate.control",
    displayName: "Structure-guided image",
    description: "Guide generation with depth or edge maps (SD 3.5 / FLUX control).",
    generationType: "IMAGE",
    providerCode: "NVIDIA_NIM",
    costTier: "partial",
    status: "active",
    category: "Image",
    inputs: [
      { key: "prompt", type: "textarea", label: "Prompt", required: true },
      { key: "sourceImageBase64", type: "image", label: "Control image", required: true },
      {
        key: "mode",
        type: "select",
        label: "Control mode",
        required: true,
        options: [
          { value: "canny", label: "Canny edges" },
          { value: "depth", label: "Depth" },
        ],
      },
    ],
  },
  {
    id: "image.remove_bg.rembg",
    displayName: "Remove background",
    description: "Cut out the subject with a transparent PNG (self-hosted rembg).",
    generationType: "IMAGE",
    providerCode: "SELF_HOST",
    costTier: "free",
    status: "active",
    category: "Image",
    inputs: [{ key: "sourceImageBase64", type: "image", label: "Source image", required: true }],
  },
  {
    id: "image.describe.vision",
    displayName: "Describe / QA image",
    description: "Caption, tag, or inspect an image with a vision-capable chat model.",
    generationType: "CHAT",
    providerCode: "NVIDIA_NIM",
    costTier: "partial",
    status: "active",
    category: "Image",
    inputs: [
      { key: "sourceImageBase64", type: "image", label: "Image", required: true },
      {
        key: "prompt",
        type: "textarea",
        label: "Question",
        placeholder: "Describe this image in detail.",
      },
    ],
  },
  {
    id: "image.generate.puter",
    displayName: "Quick image (browser)",
    description: "Generate a still in the browser with Puter. No server GPU; 0 credits.",
    generationType: "IMAGE",
    providerCode: "PUTER",
    costTier: "free",
    status: "active",
    category: "Image",
    inputs: [
      {
        key: "prompt",
        type: "textarea",
        label: "Prompt",
        required: true,
        placeholder: "A watercolor city at dawn…",
      },
    ],
  },
  {
    id: "video.generate.frame",
    displayName: "Video from frame",
    description: "Animate from a hero frame with Agnes Video 2.5 Flash (keyframe mode).",
    generationType: "VIDEO",
    providerCode: "AGNES",
    costTier: "partial",
    status: "active",
    category: "Video",
    inputs: [
      {
        key: "prompt",
        type: "textarea",
        label: "Motion prompt",
        required: true,
        placeholder: "Camera slowly pans right, clouds drift…",
      },
      { key: "sourceImageBase64", type: "image", label: "First frame", required: true },
      {
        key: "seconds",
        type: "select",
        label: "Duration",
        options: [
          { value: "4", label: "4 seconds" },
          { value: "5", label: "5 seconds" },
          { value: "8", label: "8 seconds" },
          { value: "10", label: "10 seconds" },
          { value: "12", label: "12 seconds" },
        ],
      },
      {
        key: "aspectRatio",
        type: "select",
        label: "Aspect ratio",
        options: [
          { value: "16:9", label: "16:9" },
          { value: "9:16", label: "9:16" },
          { value: "1:1", label: "1:1" },
          { value: "4:3", label: "4:3" },
          { value: "3:4", label: "3:4" },
          { value: "21:9", label: "21:9" },
        ],
      },
    ],
  },
];

/** @type {Map<string, ToolDefinition>} */
const TOOLS_BY_ID = new Map(TOOL_DEFINITIONS.map((tool) => [tool.id, tool]));

/**
 * @param {string} toolId
 * @returns {ToolDefinition | null}
 */
function getToolById(toolId) {
  return TOOLS_BY_ID.get(toolId) ?? null;
}

function listTools() {
  return TOOL_DEFINITIONS.map((tool) => ({ ...tool }));
}

module.exports = { TOOL_DEFINITIONS, getToolById, listTools };
