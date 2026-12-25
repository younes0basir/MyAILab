# MyAILab — implementation roadmap (todo steps)

**North star:** Tell MyAILab what you want; the backend decides which agents and tools run ([architecture spec](MYAILAB_HYBRID_AGENT_PLAN.md)).

| Document | Use for |
| --- | --- |
| [PLAN.md](PLAN.md) | As-built status, database schema, env vars |
| [MYAILAB_HYBRID_AGENT_PLAN.md](MYAILAB_HYBRID_AGENT_PLAN.md) | Router, orchestrator, agents, SSE contracts |
| [docs/TOOLS_CATALOG.md](docs/TOOLS_CATALOG.md) | Tools shelf: `tool_id` registry, MVP shortlist, free/partial-free providers |
| **This file** | Ordered checklist — what to build next |

Mark items `[x]` when done. Steps are grouped by milestone **M0–M8**.

-----

## M0 — Documentation and env (no product code)

- [x] Create this `ROADMAP.md` with sequenced todo steps
- [x] Add architecture pointer and link here from [PLAN.md](PLAN.md)
- [x] Add doc index at top of [MYAILAB_HYBRID_AGENT_PLAN.md](MYAILAB_HYBRID_AGENT_PLAN.md)
- [x] Extend [backend/.env.example](backend/.env.example) with optional `NVIDIA_AGENT_*` model overrides (see NVIDIA section below for copy-paste block)

---

## NVIDIA text layer (applies from M1 onward)

All **language** work uses the **orchestrator** key (`Nvidia_API_base` / `NVIDIA_ORCHESTRATOR_API_KEY`) and `https://integrate.api.nvidia.com/v1`. **Image pixels** use the **direct** key (`Nvidia_API_KEY`) on `ai.api.nvidia.com`. **Video** uses Agnes.

**NIM catalog-first:** Use only `model` ids returned by `GET /v1/models` for your key ([NIM LLM APIs](https://docs.api.nvidia.com/nim/reference/llm-apis)). Pick **different catalog models per role**; optional env overrides below.

| Role | Env override (optional) | Preset candidates (first id found in your catalog) |
| --- | --- | --- |
| Router | `NVIDIA_AGENT_ROUTER_MODEL` | `nvidia/nemotron-mini-4b-instruct`, `nvidia/llama-3.1-nemotron-nano-8b-v1`, `nvidia/nvidia-nemotron-nano-9b-v2` |
| Context / extract | `NVIDIA_AGENT_CONTEXT_MODEL` | Same as router |
| Planner | `NVIDIA_AGENT_PLANNER_MODEL` | `nvidia/llama-3.3-nemotron-super-49b-v1.5`, `nvidia/llama-3.3-nemotron-super-49b-v1`, `nvidia/nemotron-3-super-120b-a12b` |
| Chat | `NVIDIA_AGENT_CHAT_MODEL` | `nvidia/llama-3.3-nemotron-super-49b-v1.5`, `meta/llama-3.1-70b-instruct`, `meta/llama-3.1-8b-instruct` |
| Code | `NVIDIA_AGENT_CODE_MODEL` | `nvidia/llama-3.3-nemotron-super-49b-v1.5`, `deepseek-ai/deepseek-coder-6.7b-instruct`, `qwen/qwen2.5-coder-7b-instruct` |
| Synthesis | `NVIDIA_AGENT_SYNTHESIS_MODEL` | Same tier as chat presets |

Run once to see what your account exposes:

```bash
curl -sS -H "Authorization: Bearer $ORCHESTRATOR_KEY" https://integrate.api.nvidia.com/v1/models
```

Optional block for `backend/.env.example`:

```bash
# NVIDIA_AGENT_ROUTER_MODEL=nvidia/llama-3.1-nemotron-nano-8b-v1
# NVIDIA_AGENT_CONTEXT_MODEL=
# NVIDIA_AGENT_PLANNER_MODEL=nvidia/llama-3.3-nemotron-super-49b-v1.5
# NVIDIA_AGENT_CHAT_MODEL=
# NVIDIA_AGENT_CODE_MODEL=
# NVIDIA_AGENT_SYNTHESIS_MODEL=
```

---

## M1 — Stream A: Platform baseline

**Depends on:** existing auth, Postgres schema (`conversations`, `messages`).

### A1 — Persist conversations and messages

- [x] Add `backend/routes/conversations.js` (or nested under `/api/account`): list, create, get, patch title/pin/archive, soft-delete
- [x] Append user and assistant rows to `messages` (role, content, `metadata` for media)
- [x] Add `frontend/src/lib/conversationService.js` and load sidebar from API
- [x] Migrate off `localStorage` as source of truth (`myailab.chat.v2` → optional cache only)
- [ ] **Exit:** New chat survives refresh and login on another device

### A2 — Real chat via NVIDIA NIM (integrate)

- [x] Extend [`backend/services/ai/orchestrator/nvidiaIntegrateClient.js`](backend/services/ai/orchestrator/nvidiaIntegrateClient.js): `chatCompletion`, `chatCompletionStream`, `chatCompletionJson`
- [x] Add [`backend/services/ai/models/nimChatCatalog.js`](backend/services/ai/models/nimChatCatalog.js): `refreshCatalog`, `resolveModelForRole`, validate env overrides
- [x] Seed SQL: `ai_models` rows with `generation_type = CHAT`, `model_key` = catalog id, `provider_id` = NVIDIA_NIM _(note: CHAT models are sourced live from `GET /v1/models`, not seeded — see `007_nim_chat_models.sql`)_
- [x] Add `POST /api/ai/generations/chat` (streaming response)
- [x] Replace mock in [`frontend/src/lib/chatService.js`](frontend/src/lib/chatService.js) / [`useChat.js`](frontend/src/hooks/useChat.js) for chat mode
- [x] Replace fake GPT/Claude list in [`frontend/src/data/models.js`](frontend/src/data/models.js) with CHAT models from `GET /api/ai/models`
- [x] Write `ai_generations` + `usage_logs` for CHAT (tokens when available)
- [ ] **Exit:** New chat survives refresh and login on another device

### A3 — Link generations to threads

- [ ] Client always sends server `conversationId` on image/video/chat calls
- [ ] **Exit:** `ai_generations.conversation_id` set for new work

---

## M2 — Stream B: Agent foundation (simple path)

**Depends on:** A2 recommended; can bridge with client-sent `history` until A1 is done.

### B0 — NIM chat catalog in product

- [x] Cache `GET /v1/models` with TTL; log resolved model per role at startup
- [x] Expose CHAT models on existing `GET /api/ai/models`
- [x] **Exit:** No hardcoded single model for all roles; presets ∩ catalog

### B1 — Contracts and registries

- [x] Define shared `AgentResult` (hybrid §16) in e.g. `backend/services/ai/agents/types.js`
- [x] Tool registry + `POST /api/ai/tools/:toolId` + `agentToolBridge.js` _(chat/image/video/code agent wrappers and `/api/ai/agent` still open)_
- [ ] **Exit:** One standard shape for all agent outputs

### B2 — LLM router

- [x] `backend/services/ai/orchestrator/router.js` — `chatCompletionJson`, schema: `SIMPLE` + `agent` or `COMPLEX` _(partial: router runs inside `chatGenerationService` on `POST /api/ai/generations/chat`, not on `POST /api/ai/agent`; agents are `chat` / `image` / `video`; `COMPLEX` is no longer advertised and falls back to chat until M3)_
- [x] No keyword routing (`message.includes("image")` forbidden) _(frontend `resolveKind` no longer guesses image/video in Chat mode — it defers to the backend router)_
- [ ] **Exit:** Unit-testable router output for sample prompts

### B3 — Agent HTTP entry

- [x] `backend/routes/ai/agent.js` → mount `POST /api/ai/agent` in [`backend/routes/ai/index.js`](backend/routes/ai/index.js)
- [x] Body: `conversationId`, `message` or `messages`, optional `modeHint` (`chat` | `image` | `video` | `code`), optional `history`
- [ ] **Exit:** Authenticated POST returns agent response for simple routes _(manual MVP prompts)_

### B4 — Tools and specialized agents

- [x] `tools/imageTool.js` → [`imageGenerationService`](backend/services/ai/generations/imageGenerationService.js)
- [x] `tools/videoTool.js` → [`videoGenerationService`](backend/services/ai/generations/videoGenerationService.js)
- [x] `tools/chatTool.js` / `tools/codeTool.js` → integrate client + role models
- [x] `agents/chatAgent.js`, `imageAgent.js`, `videoAgent.js`, `codeAgent.js` — tools only, no provider imports
- [ ] **Exit:** Hybrid §29 simple examples work via `/api/ai/agent`

### B5 — Frontend chat entry (agent)

- [x] Chat stream via `POST /api/ai/agent` in [`frontend/src/lib/chatGenerationService.js`](frontend/src/lib/chatGenerationService.js) (used from [`useChat.js`](frontend/src/hooks/useChat.js))
- [x] Keep Image/Video modes on direct `/api/ai/generations/*` for now (hybrid §26)
- [x] Puter stays browser-only in Image mode; not required for agent MVP
- [ ] **Exit:** User in Chat mode does not pick agent manually for normal requests _(verify in UI)_

**Milestone M2 complete when:** Simple chat, image, video, and code requests route through the agent API.

---

## M3 — Stream C: Master orchestrator (complex path)

### C1 — Planner

- [ ] `backend/services/ai/orchestrator/planner.js` — JSON plan: `goal`, `steps[]`, `depends_on[]` (hybrid §8)
- [ ] Use `NVIDIA_AGENT_PLANNER_MODEL` / catalog preset

### C2 — Executor

- [ ] `backend/services/ai/orchestrator/executor.js` — topological sort; parallel independent steps (hybrid §9)
- [ ] Sequential image → video: pass Cloudinary URL as `firstFrame` / keyframe ([`buildVideoCreateBody`](backend/providers/agnes/videoRequest.js))

### C3 — Synthesizer

- [ ] `backend/services/ai/orchestrator/synthesizer.js` — one markdown reply from step outputs

### C4 — Partial failure

- [ ] Orchestrator returns per-step status; user sees mixed success (hybrid §24)

- [ ] **Exit M3:** “Futuristic city image then 10s video” and image+video+code+campaign-style prompts

---

## M4 — Stream D (part 1): SSE and activity UI

### D1 — Server-Sent Events

- [ ] SSE on agent run: `run_started`, `planning`, `agent_started`, `agent_progress`, `agent_completed`, `agent_failed`, `synthesis_started`, `final_response`, `run_completed` (hybrid §18)

### D2 — Activity panel

- [ ] UI component in [`ChatLayout`](frontend/src/components/ChatLayout.jsx): step list, progress, Cancel
- [ ] **Exit:** User sees “MyAI is working” during multi-step runs

---

## M5 — Stream A3 + D (part 2): Persisted runs

### D3 — Database agent runs (after event shape stable)

- [ ] Migration: `agent_runs`, `agent_steps` (hybrid §22)
- [ ] Link steps to `ai_generations` and `assets`

### A3 — (if not done in M1)

- [ ] Confirm all agent-triggered gens linked to `conversation_id`

---

## M6 — Stream F (part 1): Credits

- [ ] On register: Free `subscriptions`, `credit_balances`, `SUBSCRIPTION_GRANT` (100 default)
- [ ] Reserve / commit / refund on each tool call; multi-step estimate before complex runs (hybrid §23)
- [ ] Show balance in studio or settings
- [ ] **Defer:** Stripe / Pro / Pro+ until caps work on Free

---

## M7 — Stream D4 + E: Async video and model selection

### D4 — Async video

- [ ] Insert `ai_jobs`; return `202` + poll or SSE instead of blocking POST until Agnes finishes
- [ ] Composer controls: duration, aspect, keyframe/reference (optional)

### E1 — Model selector

- [ ] `modelSelector.js`: CHAT from `ai_models` ∩ catalog; IMAGE/VIDEO existing registry; user preferences

### E2 — Fallbacks

- [ ] On 404 from NIM, try next preset in role list; never use ids outside `GET /models`

---

## M8 — Stream F (rest) + G: Reliability and advanced agents

### F2 — Plan caps and flags

- [ ] Enforce `plans` limits and `system_settings` (maintenance, feature toggles)

### F3 — Reliability

- [ ] Retries, timeouts, error classification (hybrid Phase 8)

### G — Advanced agents (later)

- [ ] Research, Vision, File, Web, Data agents (hybrid Phase 9) — only after M2–M4 stable

---

## MVP examples (track manually until automated tests exist)

| Prompt | Expected path |
| --- | --- |
| “Explain React hooks.” | Router → ChatAgent |
| “Create an image of a futuristic city.” | Router → ImageAgent |
| “Write a React navbar.” | Router → CodeAgent |
| “Create a city image and turn it into a 10 second video.” | Router → Master → Image → Video → Synthesis |
| “Image, video, and React landing hero for the same concept.” | Parallel where possible → Synthesis |

---

## Success criteria (from hybrid §30)

| Criterion | Target milestone |
| --- | --- |
| User does not pick agent for normal chat requests | M2 / B5 |
| Router distinguishes simple vs complex | M2 / B2, M3 / C1 |
| Simple = one agent | M2 |
| Complex = auto plan | M3 |
| Dependent tasks get prior outputs (e.g. image URL → video) | M3 / C2 |
| Independent tasks can run in parallel | M3 / C2 |
| Results persisted (`ai_generations`, `assets`, messages) | M1 / A1–A2, M5 |
| Uses existing provider abstraction (tools → services) | M2 / B4 |
| Credits respected | M6 |
| Long tasks show progress | M4 / M7 |
| Failed steps retried or reported | M3 / C4, M8 / F3 |
| User sees workflow | M4 / D2 |
| Final response synthesized | M3 / C3 |
| Explicit Image/Video modes still work | M2 / B5 |

---

## Backend files to create (reference — hybrid §20)

```text
backend/routes/ai/agent.js
backend/services/ai/orchestrator/router.js
backend/services/ai/orchestrator/planner.js
backend/services/ai/orchestrator/executor.js
backend/services/ai/orchestrator/synthesizer.js
backend/services/ai/orchestrator/contextManager.js
backend/services/ai/orchestrator/stateManager.js
backend/services/ai/orchestrator/nvidiaIntegrateClient.js  (extend)
backend/services/ai/models/nimChatCatalog.js
backend/services/ai/models/modelSelector.js
backend/services/ai/agents/chatAgent.js
backend/services/ai/agents/imageAgent.js
backend/services/ai/agents/videoAgent.js
backend/services/ai/agents/codeAgent.js
backend/services/ai/tools/chatTool.js
backend/services/ai/tools/imageTool.js
backend/services/ai/tools/videoTool.js
backend/services/ai/tools/codeTool.js
```

---

## Explicit deferrals

- **Qwen / NVPCB image edit tools** — self-hosted NIM only (no hosted `ai.api.nvidia.com` slug; local GPU ~24GB+). Shelf tool `image.edit.qwen` is `planned` until `NVIDIA_QWEN_IMAGE_EDIT_INFER_URL` is wired.
- `agent_runs` tables until D3 (in-memory / SSE first)
- Puter inside agent orchestration
- Paid Agnes tiers (1080P / 2K)
- Billing provider (Pro / Pro+)
- Organizations, public gallery, mobile apps

---

## Current focus (skip image edit)

Work in this order; image edit is out of scope until a remote or local NIM exists.

| Priority | Milestone | What’s left |
| --- | --- | --- |
| 1 | **M1 / A3** | Confirm `conversationId` on every generation path (studio + Tools UI + regenerate); mark A1/A3 exit when verified |
| 2 | **M2 / B3–B5** | `POST /api/ai/agent`, thin agents/tools, chat mode calls agent API (Image/Video modes stay on `/api/ai/generations/*`) |
| 3 | **M2 / B2** | Router unit tests + sample prompts from MVP table |
| 4 | **M3** | Planner → executor → synthesizer for multi-step (image → video) |
| 5 | **M4–M5** | SSE activity UI + persisted `agent_runs` |
| 6 | **M6–M7** | Credits, async video, composer video controls |
| 7 | **M8** | Plan caps, retries, advanced agents |

**Already shipped:** M0, M1 A1–A2 (persisted threads + real NIM chat + router in chat stream), M2 B0–B2 (partial), tools registry + `POST /api/ai/tools/:toolId` (minus deferred Qwen edit).

---

## Logical timeline (not calendar)

```text
M0  Docs + env example
M1  A1–A2–A3  Persist threads + real NIM chat
M2  B0–B5     Agent API + simple routing
M3  C1–C4     Orchestrator MVP
M4  D1–D2     SSE + activity UI
M5  D3 + A3   Persisted agent runs
M6  F1        Credits
M7  D4 + E    Async video + model selector
M8  F2–F3 + G Reliability + advanced agents
```
