# MyAILab — Tools catalog

**Purpose:** Define AI **Tools** as standalone studio workflows (upload + options → one result), each with a stable `tool_id` for the future agent tool registry ([ROADMAP.md](../ROADMAP.md) **M2 B4**).

**Implementation:** Registry and API live in `backend/services/ai/tools/` and `GET|POST /api/ai/tools`. Studio UI: `/app/tools` (sidebar **Tools**). MVP shelf tools are **active** except **`image.edit.qwen`** (`planned` — self-hosted Qwen NIM only; see [ROADMAP.md](../ROADMAP.md) deferrals). Optional: `NVIDIA_TOOL_VISION_MODEL`, `NVIDIA_OPENAI_IMAGE_EDIT_PATH`, `NVIDIA_QWEN_IMAGE_EDIT_INFER_URL`, `npm install @imgly/background-removal-node` in `backend/`.

**Related docs**

| Document | Use for |
| --- | --- |
| [PLAN.md](../PLAN.md) | As-built providers, credits, generation endpoints |
| [ROADMAP.md](../ROADMAP.md) | Build order (registry, `/api/ai/agent`, orchestrator) |
| [MYAILAB_HYBRID_AGENT_PLAN.md](../MYAILAB_HYBRID_AGENT_PLAN.md) | Router, planner, tool wiring |

**Cost legend**

| Label | Meaning |
| --- | --- |
| **Free** | No marginal API cost (browser, self-host, or platform path with 0 credits) |
| **Partial** | NVIDIA Developer preview / rate limits, promo pricing, or third-party free tier; production or heavy use needs BYOK or paid tier |
| **BYOK** | User supplies API key via existing credential flow ([backend/config/byokProviders.js](../backend/config/byokProviders.js)) |

---

## What “Tools” is (vs Chat / Image / Video)

Today the composer uses three **modes**. **Tools** is a fourth surface: focused apps (one job each). Later, the same `tool_id` values are what the orchestrator invokes; generations stay internal (`/api/ai/generations/*` today).

```mermaid
flowchart LR
  subgraph phase1 [Phase 1 standalone]
    ToolsUI[Tools UI]
    ToolAPI["POST /api/ai/tools/:toolId"]
    ToolsUI --> ToolAPI
  end
  subgraph phase2 [Phase 2 combined]
    Agent["POST /api/ai/agent"]
    Registry[tool registry]
    Agent --> Registry
    Registry --> ToolAPI
  end
```

**Planned HTTP shape (not implemented):** `POST /api/ai/tools/:toolId` with a JSON body matching each tool’s `inputs` schema below.

---

## `tool_id` naming

Pattern: `{domain}.{action}.{variant}`

| Segment | Examples |
| --- | --- |
| `domain` | `image`, `video`, `chat`, `audio`, `doc`, `combo` |
| `action` | `generate`, `edit`, `describe`, `remove_bg`, `upscale`, `ocr` |
| `variant` | Provider or model family (`qwen`, `kontext`, `rembg`, `puter`) |

Rules:

- IDs are **stable**; `model_key` can change behind the same tool.
- Map to existing `ai_generation_type`: `CHAT`, `IMAGE`, `VIDEO`, `CODE` ([backend/database.sql](../backend/database.sql)).
- Store `tool_id` in `ai_generations.metadata` when analytics per tool are needed (optional until M5+).

---

## MVP v1 shelf (8 tools)

Recommended first Tools page. Image-heavy; defers 3D, doc Q&A, and TTS.

| Priority | `tool_id` | Display name | `generation_type` | Provider | Cost | Build note |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `image.edit.qwen` | Image edit (instruction) | IMAGE | NVIDIA_NIM | Partial | Generalize beyond NVPCB seed; OpenAI-compatible edit API |
| 2 | `image.edit.flux_klein` | Multi-reference edit | IMAGE | NVIDIA_NIM | Partial | Up to 8 input images (FLUX.2 / FLUX.3 Klein) |
| 3 | `image.edit.kontext` | Inpaint / in-context edit | IMAGE | NVIDIA_NIM | Partial | `flux.1-kontext-dev` |
| 4 | `image.generate.control` | Structure-guided image | IMAGE | NVIDIA_NIM | Partial | SD 3.5 or FLUX depth/canny control |
| 5 | `image.remove_bg.rembg` | Remove background | IMAGE | Self-host (rembg) | Free | Complements edit tools; PNG with alpha |
| 6 | `image.describe.vision` | Describe / QA image | CHAT | NVIDIA_NIM (integrate) | Partial | Vision-capable chat; caption, tags, defect checklist |
| 7 | `image.generate.puter` | Quick image (browser) | IMAGE | PUTER | Free | Reuse Puter path; 0 credits |
| 8 | `video.generate.frame` | Video from frame | VIDEO | AGNES | Partial | Entry from Tools; hero frame → Agnes 2.5 Flash |

### MVP registry detail (inputs → output)

#### `image.edit.qwen`

| Field | Value |
| --- | --- |
| **Inputs** | `prompt` (required), `sourceImage` (required, file or base64), optional `referenceImages[]` (2509/2511), optional `steps`, `seed` |
| **Output** | IMAGE asset (Cloudinary URL) |
| **Model candidates** | `qwen-image-edit`, `qwen-image-edit-2509`, `qwen-image-edit-2511` |
| **Existing code** | [imageGenerationService.js](../backend/services/ai/generations/imageGenerationService.js), seed `qwen-image-edit-nvpcb-ovsl2sl` |
| **Orchestration** | Output URL → `video.generate.frame` (`firstFrame`) |

#### `image.edit.flux_klein`

| Field | Value |
| --- | --- |
| **Inputs** | `prompt`, `sourceImages[]` (1–8), optional steps |
| **Output** | IMAGE asset |
| **Model candidates** | `black-forest-labs/flux.2-klein-4b`, FLUX.3 Klein variants |
| **Orchestration** | Same as qwen edit → video |

#### `image.edit.kontext`

| Field | Value |
| --- | --- |
| **Inputs** | `prompt`, `sourceImage`, optional `aspectRatio` |
| **Output** | IMAGE asset |
| **Model candidates** | `flux.1-kontext-dev` |
| **Orchestration** | Thumbnail variants → video keyframe |

#### `image.generate.control`

| Field | Value |
| --- | --- |
| **Inputs** | `prompt`, `controlImage`, `mode` (`canny` \| `depth`) |
| **Output** | IMAGE asset |
| **Model candidates** | `stabilityai/stable-diffusion-3.5-large`, `flux.1-dev` (control modes per NIM Visual GenAI docs) |

#### `image.remove_bg.rembg`

| Field | Value |
| --- | --- |
| **Inputs** | `sourceImage` |
| **Output** | IMAGE asset (RGBA PNG) |
| **Implementation** | New small service or worker; no NVIDIA call |
| **Orchestration** | First step in `combo.product_shot` |

#### `image.describe.vision`

| Field | Value |
| --- | --- |
| **Inputs** | `sourceImage`, `question` (optional default: “Describe this image”) |
| **Output** | CHAT text (optional: structured JSON in metadata) |
| **Implementation** | Multimodal message via [nvidiaIntegrateClient.js](../backend/services/ai/orchestrator/nvidiaIntegrateClient.js) |

#### `image.generate.puter`

| Field | Value |
| --- | --- |
| **Inputs** | `prompt` (browser-side generation) |
| **Output** | IMAGE asset |
| **Existing** | Puter in Image mode; credit cost 0 per [PLAN.md](../PLAN.md) |

#### `video.generate.frame`

| Field | Value |
| --- | --- |
| **Inputs** | `prompt`, `firstFrame` (URL or upload), optional reference images |
| **Output** | VIDEO asset |
| **Existing** | [videoGenerationService.js](../backend/services/ai/generations/videoGenerationService.js), Agnes 2.5 Flash |

---

## Full catalog by tier

### Tier A — Extend current stack (best batch after MVP polish)

| `tool_id` | Display name | User flow | Provider / models | Cost | `generation_type` | Status in product |
| --- | --- | --- | --- | --- | --- | --- |
| `image.generate.text` | Text-to-image | Prompt → still | FLUX.2 Klein, Qwen-Image, SD 3.5 | Partial | IMAGE | **Done** (Image mode) |
| `image.edit.qwen` | Image edit | Upload + instruction | Qwen-Image-Edit family | Partial | IMAGE | Partial (NVPCB-specific seed) |
| `image.edit.flux_klein` | Multi-ref edit | Refs + text | FLUX.2/3 Klein | Partial | IMAGE | Not started |
| `image.edit.kontext` | In-context edit | Upload + targeted change | FLUX.1 Kontext | Partial | IMAGE | Not started |
| `image.generate.control` | ControlNet-style | Edge/depth + prompt | SD3.5 / FLUX control | Partial | IMAGE | Not started |
| `image.generate.puter` | Browser image | Prompt in browser | Puter | Free | IMAGE | **Done** |
| `video.generate.text` | Text-to-video | Prompt → clip | Agnes Video 2.5 Flash | Partial | VIDEO | **Done** (Video mode) |
| `chat.explain.text` | Explain / summarize | Text (+ optional paste) | NIM integrate chat | Partial | CHAT | **Done** (Chat mode) |

**Pipeline note:** Any IMAGE tool output can feed `video.generate.frame` (ROADMAP **C2** image → video).

### Tier B — Additional NVIDIA NIM (same key story)

| `tool_id` | Display name | User flow | Models / API | Cost | `generation_type` |
| --- | --- | --- | --- | --- | --- |
| `image.mesh.trellis` | Image → 3D | Photo or prompt → mesh file | TRELLIS | Partial | IMAGE or FILE |
| `image.describe.vision` | Describe image | Upload → caption / QA | Vision chat on integrate | Partial | CHAT |
| `image.compare.vision` | Compare two images | Two uploads → narrative diff | Chat + two images | Partial | CHAT |
| `image.upscale.nim` | Upscale | Upload → higher res | Catalog-dependent NIM | Partial | IMAGE |
| `image.segment.sam` | Segmentation mask | Upload → mask PNG | SAM-class NIM if on key; else rembg | Partial / Free | IMAGE |

### Tier C — Multi-provider (free / partial, BYOK-friendly)

| `tool_id` | Display name | User flow | Provider options | Cost | `generation_type` |
| --- | --- | --- | --- | --- | --- |
| `image.remove_bg.rembg` | Remove background | Upload → PNG α | rembg self-host; HF Inference | Free / Partial | IMAGE |
| `image.upscale.esrgan` | Upscale 2×/4× | Upload → still | Real-ESRGAN self-host; Replicate/Fal credits | Free / Partial | IMAGE |
| `doc.ocr.tesseract` | OCR | Scan → text | Tesseract + optional NIM cleanup | Free + Partial | CHAT or FILE |
| `doc.qa.gemini` | Document Q&A | PDF/text → answers | Gemini Flash free tier; Groq | Partial | CHAT |
| `text.translate.chat` | Translate | Snippet → FR/EN/AR | NIM chat or Gemini | Partial | CHAT |
| `audio.tts.edge` | Text-to-speech | Script → audio | Edge TTS; ElevenLabs free tier | Free / Partial | AUDIO (asset) |
| `audio.stt.browser` | Speech-to-text | Mic/file → text | Web Speech; Groq Whisper | Free / Partial | CHAT |
| `code.generate.nim` | Code / SQL snippet | Describe → snippet | NIM code-role models | Partial | CODE |
| `web.summarize.fetch` | Page summary | URL → summary | Fetch + extract + chat | Free + Partial | CHAT |

Extend `ai_provider_type` only when implementing a row (today: `NVIDIA_NIM`, `AGNES`, `PUTER`, `MOCK`).

### Tier D — Combo tools (orchestrator presets, not separate APIs)

| `tool_id` | Steps | Building blocks | `depends_on` hints |
| --- | --- | --- | --- |
| `combo.product_shot` | bg remove → relight/edit → upscale | rembg + Kontext/Qwen + upscale | `image.remove_bg.rembg` → `image.edit.kontext` → `image.upscale.esrgan` |
| `combo.storyboard_video` | N boards → pick frame → video | image gen/edit + Agnes | `image.generate.text` × N → `video.generate.frame` |
| `combo.localized_explainer` | summarize → translate → TTS | chat + translate + Edge TTS | `chat.explain.text` → `text.translate.chat` → `audio.tts.edge` |
| `combo.pcb_pipeline` | render → photo edit → report | Qwen NVPCB + vision | `image.edit.qwen` → `image.describe.vision` |
| `combo.thumbnail_factory` | prompt → image → aspect variants | FLUX + Kontext | `image.generate.text` → `image.edit.kontext` |

---

## Implementation checklist (when coding starts)

1. **Registry module** — `tool_id` → handler, inputs schema, `generation_type`, default credits ([ROADMAP B1/B4](../ROADMAP.md)).
2. **Route** — `POST /api/ai/tools/:toolId` delegates to existing generation services where possible.
3. **Frontend** — Tools grid or sidebar; one form per MVP tool; reuse media result cards.
4. **Persistence** — `metadata.tool_id` on `ai_generations`; link to `conversation_id` when A3 is done.
5. **Credits** — Puter/rembg at 0 or minimal; NVIDIA/Agnes per seed tables; BYOK bypasses platform key when configured.

---

## Explicitly out of scope (not “free enough”)

Paid-only APIs with no BYOK path: most premium clip hosts, high-volume commercial bg-removal APIs, unofficial Midjourney bridges, and unbounded scraper/search stacks. Prefer NVIDIA Developer preview, Puter, Agnes promo, self-host, or documented free tiers + BYOK.

---

## Changelog

| Date | Change |
| --- | --- |
| 2026-10-24 | Initial catalog: MVP 8, tiers A–D, `tool_id` scheme |
