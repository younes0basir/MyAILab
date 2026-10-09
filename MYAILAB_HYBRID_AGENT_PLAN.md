# MyAILab — Hybrid Router + Multi-Agent Improvement Plan

> **Docs index:** [ROADMAP.md](ROADMAP.md) — sequenced todo steps (M0–M8). [PLAN.md](PLAN.md) — as-built status and database schema. This file is the architecture spec.

## 1. Goal

Transform MyAILab from a platform with separate Chat, Image, and Video generation paths into an intelligent AI workspace.

The target architecture is:

```text
                         USER MESSAGE
                              |
                              v
                     +------------------+
                     | INTELLIGENT      |
                     | ROUTER           |
                     +--------+---------+
                              |
                    +---------+---------+
                    |                   |
                  SIMPLE              COMPLEX
                    |                   |
                    v                   v
             SPECIALIZED AGENT     MASTER ORCHESTRATOR
                                      |
                                      v
                                   PLANNER
                                      |
                         +------------+------------+
                         |            |            |
                         v            v            v
                       CHAT         IMAGE        CODE
                                      |
                                      v
                                     VIDEO
                                      |
                                      v
                                  SYNTHESIS
                                      |
                                      v
                                     USER
```

The system must automatically understand a user message and decide whether:

1. A single specialized agent can handle it directly.
2. Multiple agents are required.
3. Tasks must run sequentially because one result depends on another.
4. Tasks can run in parallel.
5. A final synthesis step is required.

---

# 2. Main Principle

The frontend should not need to decide which AI provider or generation endpoint to call.

The user sends a request:

```http
POST /api/ai/agent
```

Example:

```json
{
  "conversationId": "uuid",
  "message": "Create a futuristic Moroccan city image and turn it into a 10 second video."
}
```

The backend decides:

```text
Router
  -> Master Orchestrator
      -> Image Agent
      -> Video Agent
```

Existing generation endpoints remain useful as internal capabilities/tools:

```text
/api/ai/generations/image
/api/ai/generations/video
```

The agent layer becomes the intelligence above them.

---

# 3. Target Architecture

```text
frontend
   |
   v
/api/ai/agent
   |
   v
+----------------------+
| Intelligent Router   |
+----------+-----------+
           |
     +-----+------+
     |            |
     v            v
  Simple        Complex
     |            |
     v            v
Specialized   Master Agent
   Agent           |
                   v
                Planner
                   |
             Agent Execution
                   |
       +-----------+-----------+
       |           |           |
       v           v           v
     Chat        Image       Code
                   |
                   v
                 Video
                   |
                   v
              Synthesizer
                   |
                   v
                Response
```

---

# 4. Components

## 4.1 Intelligent Router

### Responsibility

Determine whether a request is simple or complex and identify the initial agent or workflow.

### Inputs

- Current user message
- Conversation context
- Available agents
- Available capabilities
- User plan/credits when relevant

### Output

Use a strict structured format:

```json
{
  "route": "SIMPLE",
  "agent": "chat",
  "reason": "The user is asking for an explanation."
}
```

Or:

```json
{
  "route": "COMPLEX",
  "reason": "The request requires multiple dependent generation tasks."
}
```

### Initial routing categories

```text
CHAT
IMAGE
VIDEO
CODE
COMPLEX
```

Later:

```text
RESEARCH
VISION
FILE
DATA
WEB
```

### Important rule

Do not use keyword matching such as:

```javascript
message.includes("image")
```

Use an LLM-based structured classifier.

---

# 5. Simple Request Path

Simple requests should avoid unnecessary orchestration.

Example:

> Explain Java polymorphism.

Flow:

```text
User
 |
 v
Router
 |
 v
ChatAgent
 |
 v
Response
```

Example:

> Generate an image of a futuristic Fes.

Flow:

```text
User
 |
 v
Router
 |
 v
ImageAgent
 |
 v
Image generation tool
 |
 v
Response
```

Example:

> Write a React login component.

Flow:

```text
User
 |
 v
Router
 |
 v
CodeAgent
 |
 v
Response
```

The objective is low latency and low cost.

---

# 6. Complex Request Path

Complex requests are passed to the Master Orchestrator.

Example:

> Research AI landing pages, create a visual concept, generate an image, turn it into a 10 second video, and create the React hero section.

Flow:

```text
Router
   |
   v
Master Orchestrator
   |
   v
Planner
   |
   +--> ResearchAgent
   |
   +--> ImageAgent
   |       |
   |       v
   |    image asset
   |
   +--> VideoAgent
   |       |
   |       v
   |    video asset
   |
   +--> CodeAgent
   |
   v
SynthesisAgent
   |
   v
Final response
```

---

# 7. Master Orchestrator

The Master Orchestrator is responsible for:

- Understanding the overall goal
- Creating an execution plan
- Selecting agents
- Creating task dependencies
- Running independent tasks in parallel
- Running dependent tasks sequentially
- Passing outputs between agents
- Handling failures
- Retrying when appropriate
- Tracking execution state
- Calling the final Synthesis Agent

It should NOT directly contain provider-specific logic.

---

# 8. Planner

The planner converts the user request into a structured execution plan.

Example:

```json
{
  "goal": "Create promotional AI content",
  "steps": [
    {
      "id": "step_1",
      "agent": "chat",
      "task": "Create a visual concept",
      "depends_on": []
    },
    {
      "id": "step_2",
      "agent": "image",
      "task": "Generate the promotional image",
      "depends_on": ["step_1"]
    },
    {
      "id": "step_3",
      "agent": "video",
      "task": "Create a 10 second video using the generated image",
      "depends_on": ["step_2"]
    },
    {
      "id": "step_4",
      "agent": "code",
      "task": "Create a React hero section",
      "depends_on": ["step_1"]
    }
  ]
}
```

This creates a dependency graph.

---

# 9. Parallel Execution

Independent tasks should run simultaneously.

Example:

```text
                Planner
                   |
          +--------+--------+
          |        |        |
          v        v        v
        Chat     Image     Code
          |        |        |
          +--------+--------+
                   |
                   v
               Synthesis
```

Do not unnecessarily execute:

```text
Chat -> Image -> Code
```

when the tasks do not depend on one another.

This reduces latency.

---

# 10. Sequential Execution

Use sequential execution when an agent needs a previous result.

Example:

```text
ImageAgent
    |
    v
Generated image
    |
    v
VideoAgent
    |
    v
Generated video
```

The video agent receives the generated image asset as input.

---

# 11. Specialized Agents

## 11.1 Chat Agent

Responsibilities:

- Normal conversation
- Explanations
- Brainstorming
- Summaries
- Writing
- Reasoning
- Context-aware responses

Future tools:

```text
search
file reader
calculator
web research
```

---

## 11.2 Image Agent

Responsibilities:

- Understand image requests
- Improve image prompts
- Select an image model
- Generate images
- Edit/transform images when supported
- Validate generated results
- Store resulting assets

Potential providers/models already available:

```text
NVIDIA NIM
  - FLUX.2 Klein 4B
  - Qwen Image
  - Stable Diffusion 3.5 Large

Puter
  - Browser-side image generation
```

The existing application already supports these image paths and stores successful outputs as assets.

---

## 11.3 Video Agent

Responsibilities:

- Understand video requests
- Convert image results into video inputs
- Select duration
- Select aspect ratio
- Select video model
- Generate video
- Track long-running jobs
- Store final video assets

Current provider:

```text
Agnes Video 2.5 Flash
```

Future:

```text
Additional providers/models
```

---

## 11.4 Code Agent

Responsibilities:

- Generate code
- Explain code
- Refactor code
- Debug code
- Generate React/Express/SQL/etc.
- Review generated code
- Optionally use project files as context

Initial implementation can return code directly.

Later it can gain tools such as:

```text
read_file
search_code
write_file
run_tests
```

---

# 12. Agent vs Tool vs Model vs Provider

Keep these concepts separate.

```text
Agent
  |
  | decides WHAT to do
  v
Tool
  |
  | performs an action
  v
Model
  |
  | performs AI inference
  v
Provider
  |
  | hosts/exposes the model
  v
API/service
```

Example:

```text
ImageAgent
    |
    v
generateImage()
    |
    v
ModelSelector
    |
    v
FLUX
    |
    v
NVIDIA NIM
```

This prevents provider-specific logic from spreading throughout the application.

---

# 13. Model Selection

The agent should not hardcode a single model.

Instead:

```text
ImageAgent
    |
    v
ModelSelector
    |
    +--> User wants speed
    |
    +--> User wants quality
    |
    +--> User has limited credits
    |
    +--> Model availability
    |
    v
Selected model
```

The existing `ai_models` table should become the model registry.

Selection can consider:

- Generation type
- Model availability
- Default model
- Credit cost
- User plan
- Quality
- Speed
- File/input requirements
- Provider health

---

# 14. Agent Context

Every agent should receive a controlled context object.

```json
{
  "user": {
    "id": "..."
  },
  "conversation": {
    "id": "...",
    "title": "..."
  },
  "currentMessage": "...",
  "history": [],
  "project": {},
  "previousResults": [],
  "availableTools": [],
  "availableModels": []
}
```

Do not send unlimited conversation history to every agent.

Use a context manager to select relevant information.

---

# 15. Agent Memory

Use three levels.

## Short-term memory

Current conversation:

```text
messages
```

## Project memory

Project-specific context:

```text
projects
conversations
assets
```

## User preferences

Existing user preferences can contain things such as:

```json
{
  "defaultCreationMode": "chat",
  "defaultImageModelId": "..."
}
```

Later this can expand into agent preferences.

---

# 16. Standard Agent Output

All agents should return a common structure.

```json
{
  "agent": "image",
  "status": "COMPLETED",

  "result": {
    "type": "asset",
    "assetId": "uuid",
    "url": "..."
  },

  "metadata": {
    "model": "flux-klein-4b",
    "provider": "NVIDIA_NIM",
    "creditsUsed": 5,
    "durationMs": 8200
  },

  "nextActions": []
}
```

Possible statuses:

```text
PENDING
RUNNING
COMPLETED
FAILED
CANCELED
```

This makes orchestration predictable.

---

# 17. Execution State

The system should track a complete agent run.

Example:

```json
{
  "runId": "run_123",
  "conversationId": "conv_123",
  "status": "RUNNING",

  "steps": [
    {
      "id": "step_1",
      "agent": "image",
      "status": "COMPLETED"
    },
    {
      "id": "step_2",
      "agent": "video",
      "status": "PROCESSING",
      "progress": 62
    }
  ]
}
```

This state will later power the frontend agent activity UI.

---

# 18. Streaming / SSE

Use Server-Sent Events for agent execution updates.

Example events:

```text
run_started
planning
agent_started
agent_progress
agent_completed
agent_failed
synthesis_started
final_response
run_completed
```

Frontend experience:

```text
MyAI is working

✓ Understanding request
✓ Creating image
◌ Generating video 62%
○ Preparing final response
```

For long-running video generation, integrate this with the existing `ai_jobs` concept.

---

# 19. API Architecture

## Main endpoint

```http
POST /api/ai/agent
```

Request:

```json
{
  "conversationId": "uuid",
  "message": "Create an image and then turn it into a video."
}
```

## Existing generation endpoints

Keep:

```http
POST /api/ai/generations/image
POST /api/ai/generations/video
```

but treat them as lower-level generation capabilities.

Future:

```http
POST /api/ai/generations/chat
POST /api/ai/generations/code
```

The agent layer decides when to call them.

---

# 20. Backend Structure

Target structure:

```text
backend/
├── routes/
│   ├── aiAgent.js
│   ├── aiGenerations.js
│   └── ...
│
├── services/
│   └── ai/
│       ├── orchestrator/
│       │   ├── masterAgent.js
│       │   ├── router.js
│       │   ├── planner.js
│       │   ├── executor.js
│       │   ├── contextManager.js
│       │   ├── stateManager.js
│       │   └── synthesizer.js
│       │
│       ├── agents/
│       │   ├── chatAgent.js
│       │   ├── imageAgent.js
│       │   ├── videoAgent.js
│       │   └── codeAgent.js
│       │
│       ├── tools/
│       │   ├── chatTool.js
│       │   ├── imageTool.js
│       │   ├── videoTool.js
│       │   ├── codeTool.js
│       │   └── ...
│       │
│       ├── models/
│       │   └── modelSelector.js
│       │
│       └── providers/
│           ├── nvidia/
│           ├── agnes/
│           └── puter/
```

---

# 21. Database Integration

Neon/Postgres remains the source of truth.

The agent system should use:

```text
users
projects
conversations
messages
ai_models
ai_generations
ai_jobs
assets
usage_logs
```

Existing schema already supports most of this structure.

The main goal is to actually connect conversations/messages and generation records to the agent execution flow.

---

# 22. Agent Run Persistence

If agent workflows become important, add dedicated execution tables.

Possible:

```text
agent_runs
agent_steps
agent_events
```

Suggested relationships:

```text
users
  |
  +-- conversations
       |
       +-- agent_runs
             |
             +-- agent_steps
                    |
                    +-- ai_generations
                    +-- assets
```

Example `agent_runs`:

```text
id
user_id
conversation_id
status
goal
plan_json
started_at
completed_at
error_message
```

Example `agent_steps`:

```text
id
run_id
step_key
agent_type
status
input_json
output_json
depends_on
started_at
completed_at
error_message
```

Do not add these tables until the execution design is stable.

---

# 23. Credits Integration

Agent orchestration must respect the credit system.

Before execution:

```text
Planner
   |
   v
Estimate required operations
   |
   v
Credit check
   |
   +--> enough credits -> execute
   |
   +--> insufficient -> explain to user
```

For complex workflows:

```text
Image: 5 credits
Video: 0 credits
Code: 2 credits
------------------
Estimated: 7
```

Actual usage should be recorded after execution.

The existing credit system/schema remains the source of truth.

---

# 24. Error Handling

Agents must fail independently where possible.

Example:

```text
ImageAgent ✓
VideoAgent ✗
CodeAgent ✓
```

The entire workflow should not necessarily disappear.

The orchestrator should produce:

```text
Image created successfully.
Video generation failed.
React code was generated successfully.
```

Retry policies:

```text
Provider timeout
   -> retry

Temporary API error
   -> retry

Invalid user request
   -> do not retry

Insufficient credits
   -> stop affected task

Unsupported capability
   -> explain alternative
```

---

# 25. Safety and Permission Boundaries

Agents should only access tools explicitly available to them.

Example:

```text
ChatAgent
  -> search
  -> calculator

ImageAgent
  -> image generation
  -> asset storage

CodeAgent
  -> code tools

VideoAgent
  -> video generation
```

Never allow an arbitrary LLM response to directly execute unrestricted backend operations.

Every tool should have:

- Input validation
- Authentication
- User ownership checks
- Credit checks where applicable
- Error handling
- Logging

---

# 26. Frontend Changes

The current Chat/Image/Video modes can remain.

However, Chat becomes the main intelligent entry point.

### Current

```text
[ Chat ] [ Image ] [ Video ]
```

### Target

```text
[ Chat ] [ Image ] [ Video ]
```

but Chat can automatically orchestrate all capabilities.

Example:

```text
User:
"Create a product image and make a video from it."

MyAI:

Planning...

✓ Image Agent
◌ Video Agent

[Generated Image]

Generating video...

[Generated Video]
```

Explicit Image/Video modes remain useful for users who already know exactly what they want.

---

# 27. Agent Activity UI

Add a lightweight execution panel.

Example:

```text
┌─────────────────────────────┐
│ MyAI is working             │
│                             │
│ ✓ Planning                  │
│ ✓ Image Agent               │
│ ◌ Video Agent        62%    │
│ ○ Final response            │
│                             │
│                  [Cancel]   │
└─────────────────────────────┘
```

For complex workflows:

```text
Workflow

✓ Research
✓ Image generation
◌ Video generation
○ Code generation
○ Final synthesis
```

---

# 28. Implementation Phases

## Phase 1 — Agent Foundation

Build:

- Agent interfaces
- Agent registry
- Tool registry
- Standard agent result
- Router
- `/api/ai/agent`

Goal:

```text
User -> Router -> One Agent -> Response
```

---

## Phase 2 — Simple Routing

Implement:

```text
CHAT
IMAGE
VIDEO
CODE
```

Router determines the appropriate agent.

Goal:

```text
User -> Router -> ChatAgent
User -> Router -> ImageAgent
User -> Router -> VideoAgent
User -> Router -> CodeAgent
```

---

## Phase 3 — Master Orchestrator

Implement:

- Planner
- Executor
- Dependency graph
- Parallel execution
- Sequential execution
- Result passing

Goal:

```text
User
 -> Router
 -> Master
 -> Image
 -> Video
 -> Synthesis
```

---

## Phase 4 — Context & Memory

Implement:

- Persistent conversations
- Message history
- Project context
- Previous generated assets
- Context manager

Goal:

Agents understand what happened earlier in the conversation.

---

## Phase 5 — Model Selection

Implement:

- Model registry
- Capability matching
- Cost-aware selection
- Availability checks
- Fallback providers

Goal:

Agents choose the best available model instead of using hardcoded models.

---

## Phase 6 — Streaming & Execution State

Implement:

- Agent runs
- Agent steps
- SSE
- Progress
- Cancellation
- Retry

Goal:

The user can see what the AI is doing.

---

## Phase 7 — Credits

Integrate:

- Pre-execution credit validation
- Reservations
- Actual usage
- Refunds
- Multi-agent cost estimation

Goal:

Agent workflows respect Free/Pro/Pro+ limits.

---

## Phase 8 — Quality & Reliability

Add:

- Output validation
- Automatic retry
- Provider fallback
- Agent timeout
- Partial workflow recovery
- Error classification

---

## Phase 9 — Advanced Agents

Add:

```text
ResearchAgent
VisionAgent
FileAgent
WebAgent
DataAgent
```

Only after the core architecture is stable.

---

# 29. First MVP Definition

Do NOT try to build everything at once.

The first working version should support:

```text
                     USER
                       |
                       v
                    ROUTER
                    /     \
                   /       \
               SIMPLE     COMPLEX
                 |           |
                 v           v
              AGENT       MASTER
                             |
                          PLANNER
                             |
                    +--------+--------+
                    |        |        |
                    v        v        v
                  CHAT     IMAGE     VIDEO
```

Supported examples:

### Simple

```text
"Explain React hooks."
```

→ ChatAgent

### Simple

```text
"Create an image of a futuristic city."
```

→ ImageAgent

### Simple

```text
"Write a React navbar."
```

→ CodeAgent

### Complex

```text
"Create a futuristic city image and turn it into a 10 second video."
```

→ ImageAgent → VideoAgent

### Complex

```text
"Create an image, generate a video from it, and write React code for a landing page using the same concept."
```

→ ImageAgent + VideoAgent + CodeAgent → Synthesis

---

# 30. Success Criteria

The implementation is successful when:

- [ ] User does not need to manually select an agent for normal requests.
- [ ] Router reliably distinguishes simple and complex requests.
- [ ] Simple requests use only one agent.
- [ ] Complex requests are planned automatically.
- [ ] Multiple agents can execute in one request.
- [ ] Dependent tasks receive previous agent outputs.
- [ ] Independent tasks can execute in parallel.
- [ ] Image/video/code outputs become reusable agent inputs.
- [ ] All generation results are persisted.
- [ ] Agents use the existing provider/model abstraction.
- [ ] Credits are respected.
- [ ] Long-running tasks expose progress.
- [ ] Failed steps can be retried.
- [ ] The user can see the agent workflow.
- [ ] Final responses are synthesized naturally.
- [ ] Existing Chat/Image/Video functionality continues to work.

---

# 31. Final Target

The final MyAILab experience should feel like:

> "Tell MyAILab what you want. MyAILab decides what needs to happen."

Instead of:

```text
Choose Image
Choose model
Generate
Choose Video
Upload image
Generate
Choose Chat
Ask for code
```

The target is:

```text
User:
"Create a cinematic promotional campaign for my AI platform.
Make the main visual, turn it into a short video,
and create the React hero section."

                    ↓

              MyAILab Router
                    ↓
              Master Agent
                    ↓
                Planner
                    ↓
        ┌───────────┼───────────┐
        ↓           ↓           ↓
     Image        Video        Code
      Agent        Agent       Agent
        │           │           │
        └───────────┼───────────┘
                    ↓
                Synthesis
                    ↓
              Complete result
```

This is the core architectural direction for turning MyAILab into a real **hybrid multi-agent AI studio** rather than a collection of independent AI generation features.
