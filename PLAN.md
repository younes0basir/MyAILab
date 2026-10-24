# MyAILab — plan, schema, and status

MyAILab is one studio for three kinds of work: talk through an idea, generate a still, and generate a short video. The same thread holds the conversation and the media. The product is in open beta; access is free until billing is turned on.

**Architecture direction:** The product is moving toward a hybrid multi-agent workspace (`POST /api/ai/agent`, LLM router, orchestrator). Spec: [MYAILAB_HYBRID_AGENT_PLAN.md](MYAILAB_HYBRID_AGENT_PLAN.md). **Implementation order and checklists:** [ROADMAP.md](ROADMAP.md). **Tools catalog (planned shelf):** [docs/TOOLS_CATALOG.md](docs/TOOLS_CATALOG.md).

Source of truth for the database is [`backend/database.sql`](backend/database.sql). Existing databases also need [`backend/db/patches/007_users_preferences.sql`](backend/db/patches/007_users_preferences.sql), which the API applies on startup.

Status words used below:

- **Done** — running in the app today.
- **Schema only** — table or column exists, no product path writes or reads it.
- **Partial** — a slice works; the rest of the feature does not.
- **Not started** — neither schema usage nor product path.

---

## Idea

A person opens one chat. They stay in **Chat** to shape an idea, switch to **Image** for a still, or switch to **Video** for a few seconds of motion. Files and voice can feed the prompt. Generated media is stored, and the thread can be found again later.

The commercial shape is a credit account:

| Plan | Price | Monthly credits | Chat | Images | Videos | Code | Storage | Priority support |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Free | $0 | 100 | 100 | 20 | 2 | 50 | 1 GB | no |
| Pro | $9.99 / month | 1,000 | 1,000 | 200 | 20 | 500 | 10 GB | no |
| Pro+ | $24.99 / month | 5,000 | 5,000 | 1,000 | 100 | 2,500 | 50 GB | yes |

Credits are the unit of use. A generation reserves credits, spends them on success, and refunds them on failure. Plans cap each generation type and total storage. Beta currently ignores those caps.

Providers behind the studio:

| Provider | Role |
| --- | --- |
| NVIDIA NIM | Text-to-image (FLUX.2 Klein 4B, Qwen-Image, Stable Diffusion 3.5 Large). Later: chat through the NVIDIA integrate orchestrator. |
| Puter | Browser-side text-to-image. The result is uploaded and stored like the other images. Credit cost is 0. |
| Agnes AI | Text, keyframe, and reference video. Current model is **Agnes Video 2.5 Flash**, 720P only, $0 per second during the promotion. |
| Mock | Reserved provider for local development. Unused. |

A fourth generation type, **code**, is in the schema and the Free/Pro/Pro+ caps. It is not a mode in the UI.

---

## What is realized

### Product shell

- Landing at `/` (French copy: “Parle, crée une image, tourne un clip”).
- Register and login at `/register` and `/login`.
- Studio at `/app`, settings at `/app/settings`. Both require a session.
- Creation modes in the composer: Chat, Image, Video.
- Sidebar: new chat, search, pin, rename, delete, grouped history.
- Composer: text, file attachments (up to 8 files, 10 MB each, local only), speech-to-text, stop generation.
- Messages render markdown and code. Image and video results render as media cards.
- Conversations live in `localStorage` (`myailab.chat.v2`). They are not written to Postgres.

### Accounts

- Email and password (minimum 8 characters). Password hash stored on `users`.
- Session cookie backed by `sessions.token_hash`. Login, logout, current user.
- Blocked when `users.status` is not `ACTIVE` or `deleted_at` is set.
- Settings: first name, last name, username, timezone, locale.
- Preferences JSON: `defaultCreationMode` (`chat` | `image` | `video`), `defaultImageModelId`.
- Change password, delete account, list sessions, revoke one session, revoke every other session.

### Image generation — done

`POST /api/ai/generations/image` (authenticated).

| UI id | Model key | Where it runs | Credit cost in seed |
| --- | --- | --- | --- |
| `flux-klein-4b` | `black-forest-labs/flux.2-klein-4b` | NVIDIA NIM, server | 5 |
| `qwen-image` | `qwen-image` | NVIDIA NIM, server | 6 |
| `sd35-large` | `stabilityai/stable-diffusion-3.5-large` | NVIDIA NIM, server | 7 |
| `puter` | `puter` | Browser (Puter), then stored by the API | 0 |

Each successful call writes `ai_generations` (status `COMPLETED`), an `assets` row (Cloudinary URL), and a `usage_logs` row. Failures write `FAILED` or `CANCELED` on the generation. Output is 1024×1024.

`conversationId` and `projectId` are accepted. They are stored only when a matching Postgres row already belongs to the user. The client does not create those rows, so generations are usually unlinked.

### Video generation — done for Flash

`POST /api/ai/generations/video` (authenticated).

- Model: `agnes-video-2.5-flash` (Agnes Video 2.5 Flash).
- Modes implemented on the server: `text`, `keyframe` (`firstFrame` / `lastFrame` public URLs), `reference` (`images`, `audios`, `videos`).
- Duration 4–12 seconds. Size locked to `720P`. Aspect ratios: `21:9`, `16:9`, `4:3`, `1:1`, `3:4`, `9:16`.
- Server creates the Agnes task, polls until `completed` or `failed`, downloads the file, uploads it to Cloudinary, then writes `ai_generations`, `assets`, and `usage_logs`.
- Credit rate in config is 0 per second (Flash promotion).
- The studio UI sends a text prompt. Keyframe and reference are API-ready and not exposed as composer controls.
- The request stays open until the video finishes (poll timeout default 5 minutes). There is no `ai_jobs` row and no progress endpoint.

### API surface that exists

| Method | Path | Status |
| --- | --- | --- |
| GET | `/api/health` | Done |
| POST | `/api/auth/register` | Done |
| POST | `/api/auth/login` | Done |
| POST | `/api/auth/logout` | Done |
| GET | `/api/auth/me` | Done |
| GET / PATCH | `/api/account/settings` | Done |
| POST | `/api/account/password` | Done |
| DELETE | `/api/account` | Done |
| GET | `/api/account/sessions` | Done |
| DELETE | `/api/account/sessions` | Done |
| DELETE | `/api/account/sessions/:sessionId` | Done |
| GET | `/api/ai/models` | Done — lists active models |
| POST | `/api/ai/generations/image` | Done |
| POST | `/api/ai/generations/video` | Done |

Stack: React + Vite frontend, Express 5 API, Neon Postgres (`pg`), Cloudinary for media.

---

## What is not realized

These are the remaining product pieces. Schema for most of them already exists.

### 1. Real chat

The Chat mode is a local mock (`frontend/src/lib/chatService.js`). It streams a canned reply. The model picker (GPT, Claude, Gemini, Local LLM) does not call any provider.

`backend/services/ai/orchestrator/nvidiaIntegrateClient.js` can list models on `https://integrate.api.nvidia.com/v1`. It is not wired to a route.

To finish:

- Add `POST /api/ai/generations/chat` (or a streaming route) that calls the NVIDIA orchestrator with the selected model.
- Map UI model ids to real `ai_models` rows (`generation_type = CHAT`). Seed those models.
- Stream tokens to the composer. Write the user and assistant turns to `messages`.
- Record a `CHAT` row in `ai_generations` and `usage_logs`, with `tokens_input` / `tokens_output`.
- Stop pretending image and video prompts are answered by the mock when the real providers fail; surface the API error.

### 2. Persist the thread

Projects, conversations, and messages are unused. History disappears when local storage is cleared, and a generation cannot point at the chat that produced it.

To finish:

- CRUD for `projects` and `conversations` scoped to the user.
- Append `messages` on each send, including `model_id`, token counts, and media metadata.
- Replace `localStorage` as the source of truth. Keep a short-lived cache if needed.
- Pass the server conversation id into image and video calls so `ai_generations.conversation_id` is set.
- Archive and soft-delete (`deleted_at`, `is_archived`) from the sidebar.

### 3. Credits

`credit_balances` and `credit_transactions` are never written. Registration does not grant the Free plan’s 100 credits. Image and video record `credits_reserved` / `credits_used` on the generation row and do not touch the balance.

To finish:

- On register: create a Free `subscriptions` row, a `credit_balances` row, and a `SUBSCRIPTION_GRANT` transaction of `system_settings.default_free_credits` (seeded as 100).
- Before a generation: reject when balance is below the model `credit_cost` (and below plan caps).
- Reserve, then commit `GENERATION` or `REFUND` in the same transaction as the status change.
- Monthly reset job: `MONTHLY_RESET` from `monthly_allocation`, update `last_reset_at` / `next_reset_at`.
- Show balance in the studio and in settings.

### 4. Plans, limits, and billing

`plans` are seeded. Nothing reads them. `subscriptions.external_customer_id` and `external_subscription_id` are ready for a payment provider and are empty.

To finish:

- Enforce `max_chat_requests`, `max_image_generations`, `max_video_generations`, `max_code_requests`, and `max_storage_bytes` for the current period.
- Read `system_settings` flags: `maintenance_mode`, `image_generation_enabled`, `video_generation_enabled`, `code_generation_enabled`, `max_upload_size_mb`.
- Billing provider (not chosen in code): checkout, webhooks, status transitions `TRIALING | ACTIVE | PAST_DUE | CANCELED | EXPIRED`.
- Pricing page. Landing already has an anchor `#tarifs` and copy that says beta is free.
- Admin adjustments: `ADMIN_ADJUSTMENT`, `BONUS`, `EXPIRATION` transaction types. No admin UI exists. `users.role` is unused beyond the default `USER`.

### 5. Asset library and projects

Every stored image and video is an `assets` row, but there is no library UI and no list endpoint. Projects (`name`, `description`, `cover_url`, archive) have no API.

To finish:

- `GET /api/assets` for the signed-in user, filter by type and project.
- Project cover from a generated asset.
- Enforce storage against `plans.max_storage_bytes` using `file_size_bytes`.
- Visibility stays `PRIVATE` until a share flow exists. `PUBLIC` is in the enum only.

### 6. Video as a job

Long Agnes calls block the HTTP request. `ai_jobs` is the intended queue: `queue_name`, `external_job_id`, attempts, progress 0–100.

To finish:

- Insert `ai_jobs` when a video is accepted. Return `202` with the generation id.
- Poll Agnes in a worker. Update `progress`.
- Client polls or uses SSE until `COMPLETED` or `FAILED`.
- Composer controls for mode, duration, aspect ratio, and reference media. Upload reference files to Cloudinary first so Agnes receives a public URL.

Paid Agnes tiers (`1080P`, `1K`, `2K` at $0.040–$0.055 per second) stay out until Flash is no longer the only configured size. Vendor notes live in [`backend/agnes doc.md`](backend/agnes%20doc.md).

### 7. Code mode

`ai_generation_type` includes `CODE`. Plan caps include `max_code_requests`. No route, model, or composer mode.

To finish only after chat works: a code model row, a generation path, and a fourth composer mode — or fold code into chat and spend the code cap when the reply is a code task. Do not add the mode until that choice is made.

### 8. Account hardening still open

- Email verification (`email_verified`, `email_verified_at`). No mailer.
- Avatar (`avatar_url`). Settings do not upload one.
- Session expiry cleanup for `sessions.expires_at`.
- Admin: suspend, ban, credit adjustments, maintenance toggle.

### 9. Explicitly out of the current build

- Organizations and team seats.
- Public gallery or social feed.
- Training or fine-tuning.
- Mobile apps. The studio is a responsive web app.

---

## Suggested order

Use the milestone checklist in **[ROADMAP.md](ROADMAP.md)** (M1–M8). Summary:

1. **M1 — Persist conversations + real NIM chat** (Stream A).
2. **M2–M3 — Agent API, router, orchestrator** (Streams B–C; NVIDIA integrate for all text roles).
3. **M4–M5 — SSE, activity UI, persisted agent runs** (Stream D).
4. **M6 — Credits and plan caps** (Stream F).
5. **M7 — Async video + model selector** (D4, Stream E).
6. **M8 — Reliability, billing, advanced agents.**

Also in ROADMAP: asset library, code mode via CodeAgent, email verification, avatars, admin (as later items under M6–M8).

---

## Database schema

PostgreSQL on Neon. Extensions: `pgcrypto` (`gen_random_uuid()`).

`updated_at` is maintained by trigger `update_updated_at()` on: `users`, `plans`, `subscriptions`, `credit_balances`, `ai_providers`, `ai_models`, `projects`, `conversations`, `ai_generations`, `ai_jobs`, `assets`.

### Enums

| Enum | Values |
| --- | --- |
| `user_role` | `USER`, `ADMIN` |
| `user_status` | `ACTIVE`, `SUSPENDED`, `BANNED`, `DELETED` |
| `subscription_status` | `TRIALING`, `ACTIVE`, `PAST_DUE`, `CANCELED`, `EXPIRED` |
| `plan_interval` | `MONTHLY`, `YEARLY`, `LIFETIME` |
| `credit_transaction_type` | `SUBSCRIPTION_GRANT`, `MONTHLY_RESET`, `GENERATION`, `REFUND`, `BONUS`, `ADMIN_ADJUSTMENT`, `EXPIRATION` |
| `ai_generation_type` | `CHAT`, `IMAGE`, `VIDEO`, `CODE` |
| `generation_status` | `PENDING`, `QUEUED`, `PROCESSING`, `COMPLETED`, `FAILED`, `CANCELED` |
| `ai_provider_type` | `NVIDIA_NIM`, `AGNES`, `PUTER`, `MOCK` |
| `asset_type` | `IMAGE`, `VIDEO`, `AUDIO`, `FILE`, `CODE` |
| `asset_visibility` | `PRIVATE`, `PUBLIC` |
| `job_status` | `QUEUED`, `PROCESSING`, `COMPLETED`, `FAILED`, `CANCELED` |
| `message_role` | `SYSTEM`, `USER`, `ASSISTANT` |

### Tables

**`users`** — Done for identity and settings. Email unique, optional `password_hash`, names, unique `username`, `avatar_url`, `role`, `status`, email verification timestamps, `last_login_at`, `timezone`, `locale`, `preferences` jsonb, soft `deleted_at`.

**`sessions`** — Done. `user_id` → `users` cascade, unique `token_hash`, `ip_address`, `user_agent`, `expires_at`, `last_activity_at`.

**`plans`** — Seeded, unread by the app. `code` unique, price in cents, `billing_interval`, `monthly_credits`, per-type caps, `max_storage_bytes`, `priority_support`, `is_public`, `is_active`, `sort_order`.

**`subscriptions`** — Schema only. `user_id`, `plan_id`, `status`, period start/end, cancel/end timestamps, external customer and subscription ids.

**`credit_balances`** — Schema only. One row per user. `balance` ≥ 0, lifetime earned/used, `monthly_allocation`, reset timestamps.

**`credit_transactions`** — Schema only. Signed `amount`, `type`, `balance_before`, `balance_after`, optional `reference_type` + `reference_id` (a generation id).

**`ai_providers`** — Seeded: `NVIDIA_NIM`, `AGNES`, `PUTER`, `MOCK`.

**`ai_models`** — Seeded for image, Puter, and Agnes Flash. Unique `(provider_id, model_key)`. `generation_type`, `credit_cost`, `max_tokens`, `max_file_size_bytes`, `configuration` jsonb, `is_active`, `is_default`. No chat or code models yet.

**`projects`** — Schema only. `user_id`, `name`, `description`, `cover_url`, `is_archived`, soft `deleted_at`.

**`conversations`** — Schema only. `user_id`, optional `project_id`, `title`, optional `model_id`, `system_prompt`, `is_archived`, soft `deleted_at`.

**`messages`** — Schema only. `conversation_id` cascade, `role`, `content`, optional `model_id`, token counts, `metadata` jsonb.

**`ai_generations`** — Written by image and video. `user_id`, optional project, conversation, and model, `generation_type`, provider and model names, prompt, `negative_prompt`, `status`, credits reserved/used, token counts, `request_parameters`, `response_metadata`, error code/message, queue/start/complete timestamps.

**`ai_jobs`** — Schema only. One row per generation (`generation_id` unique), `queue_name`, `external_job_id`, `status`, `attempts`, `max_attempts`, `progress` 0–100.

**`assets`** — Written for stored images and videos. `user_id`, optional project and generation, `type`, `name`, `mime_type`, `file_size_bytes`, Cloudinary public id and URLs, dimensions, `duration_seconds`, `visibility`, `metadata`, soft `deleted_at`.

**`usage_logs`** — Written for image and video. Denormalized copy of provider, model, credits, tokens, `duration_ms`, status. Kept if the generation row is removed (`ON DELETE SET NULL`).

**`system_settings`** — Seeded, unread. Unique `key`, `value` jsonb, `description`, `is_public`.

Seeded keys: `maintenance_mode` false, `default_free_credits` 100, `max_upload_size_mb` 100, `image_generation_enabled` true, `video_generation_enabled` true, `code_generation_enabled` true.

### Relationships

```text
users
  ├── sessions
  ├── subscriptions ── plans
  ├── credit_balances
  ├── credit_transactions
  ├── projects
  │     ├── conversations ── ai_models
  │     │     └── messages ── ai_models
  │     └── assets
  ├── ai_generations ── ai_models
  │     ├── ai_jobs
  │     ├── assets
  │     └── usage_logs
  └── usage_logs

ai_providers ── ai_models
```

### Seeded models (`configuration` is the contract the API reads)

| Provider | model_key | Type | Notes |
| --- | --- | --- | --- |
| NVIDIA_NIM | `black-forest-labs/flux.2-klein-4b` | IMAGE | Default. 1024×1024, 4 steps, direct credential. Cost 5. |
| NVIDIA_NIM | `qwen-image` | IMAGE | 1024×1024, 30 steps, direct credential. Cost 6. |
| NVIDIA_NIM | `stabilityai/stable-diffusion-3.5-large` | IMAGE | Base mode, 1024×1024, 30 steps. Cost 7. |
| PUTER | `puter` | IMAGE | `{"client":"puter"}`. Cost 0. |
| AGNES | `agnes-video-2.5-flash` | VIDEO | Default video model. Text, keyframe, reference. 720P, 4–12 s, 0 credits per second. |

---

## Environment the running app expects

Backend (`backend/.env.local`):

- `DATABASE_URL` (required)
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` (required). `CLOUDINARY_API_SECRET` for signed uploads.
- `NVIDIA_API_KEY` (or `Nvidia_API_KEY`) for FLUX, Qwen, and SD 3.5.
- `Agnes_API_KEY` or `AGNES_API_KEY` for video.
- `NVIDIA_ORCHESTRATOR_API_KEY` or `Nvidia_API_base` — only needed once chat calls the orchestrator.
- `CLIENT_URL` for CORS when the frontend is not on the same origin.

Frontend: `VITE_API_URL` empty in development so `/api` is proxied to the backend.
