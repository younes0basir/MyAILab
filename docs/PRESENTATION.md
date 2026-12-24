  ---
  marp: true
  title: MyAILab — DevOps presentation
  paginate: true
  ---

  # MyAILab

  DevOps course presentation

  One studio for chat, image generation, and short video.

  **Team of 4**

  - Younes Basir
  - Adnane El Menouar
  - Wajih Ben El Adem
  - Radouane El Asri

  **Repository:** [https://github.com/younes0basir/MyAILab](https://github.com/younes0basir/MyAILab)

  ---

  # Agenda

  1. Team and GitHub repository
  2. Project idea
  3. Purpose
  4. Project details
  5. Product and architecture
  6. AI architecture and agent orchestration
  7. DevOps goal
  8. Methods in use
  9. Delivery path
  10. Environments, CI, secrets
  11. Team roles and status
  12. Demo

  ---

  # Team

  We are 4.

  | Name | DevOps role |
  | --- | --- |
  | Younes Basir | Continuous integration |
  | Adnane El Menouar | Laptop host and delivery |
  | Wajih Ben El Adem | Git flow |
  | Radouane El Asri | Quality on the pipeline |

  ---

  # GitHub repository

  Full source, history, and CI live here:

  **[https://github.com/younes0basir/MyAILab](https://github.com/younes0basir/MyAILab)**

  Open the repo to see:

  - `frontend/` — React studio
  - `backend/` — Express API, Dockerfile, database schema
  - `docker-compose.yml` — laptop API container
  - `.github/workflows/ci.yml` — lint, build, tests, SonarCloud
  - `DEVELOPMENT.md` and `DEVOPS.md` — how the team runs and delivers

  The public code is the source of truth for this presentation.

  ---

  # Project idea

  A person opens **one conversation**.

  - Stay in **Chat** to shape an idea
  - Switch to **Image** for a still
  - Switch to **Video** for a few seconds of motion

  Files and voice can feed the prompt.  
  Generated media is stored. The thread can be found again later.

  ---

  # One thread, three kinds of work

  | Mode | What it does |
  | --- | --- |
  | Chat | NVIDIA NIM streams the reply. Images and speech can be attached. |
  | Image | FLUX, Qwen, Stable Diffusion, or Puter in the browser. |
  | Video | Agnes Video 2.5 Flash · 720P · 4 to 12 seconds. |

  The user does not jump between separate apps for text, pictures, and clips.

  ---

  # Purpose — product

  Give one account a single workspace for:

  - thinking
  - illustrating
  - animating

  History, media, and settings stay in one place.

  ---

  # Purpose — DevOps

  Prove that the same application can leave `npm run dev` and run as a shared service.

  The team needs a path:

  **commit → verified build → running API → public demo**

  With:

  - secrets kept off Git
  - health visible through `/api/health`
  - no paid virtual machine

  ---

  # Project details — overview

  MyAILab is a web studio. One account holds the conversation, the generated media, and the settings.

  | Item | Detail |
  | --- | --- |
  | Product | Chat, image, and short video in one thread |
  | Status | Open beta, free until billing is turned on |
  | Users | Register, login, session cookie |
  | History | Conversations and messages stored in Postgres |
  | Media | Images and videos stored on Cloudinary |
  | Access | Browser app, no mobile install |

  The commercial shape is a credit account. Beta currently ignores plan caps.

  ---

  # Project details — user journey

  1. Open the landing page
  2. Create an account or log in
  3. Enter the studio at `/app`
  4. Write a prompt, attach files, or use speech-to-text
  5. Stay in Chat, or switch to Image or Video
  6. Read the reply, or open the generated media card
  7. Find the thread later in the sidebar
  8. Manage profile, API keys, sessions, and plan in Settings

  ---

  # Project details — studio

  The studio is the main workspace.

  - Sidebar: new chat, search, pin, rename, delete, grouped history
  - Composer: text, up to 8 files, speech-to-text, stop generation
  - Modes: Chat, Image, Video
  - Messages: markdown, code highlighting, math
  - Results: image and video cards
  - Chat mode can route a turn to chat, image, or video

  The same conversation can hold text and media.

  ---

  # Project details — image models

  | Model | Provider | Notes |
  | --- | --- | --- |
  | FLUX.2 Klein 4B | NVIDIA NIM | Text-to-image, or edit with up to 8 references |
  | FLUX.3 Image Klein | NVIDIA NIM | Default still model, 1024×1024 |
  | Qwen-Image | NVIDIA NIM | Detail and typography |
  | Qwen Image Edit NVPCB | NVIDIA NIM | Needs a source image |
  | SD 3.5 Large | NVIDIA NIM | Prompt fidelity |
  | Puter | Browser | Runs on the user Puter account, 0 credits |

  Successful images are uploaded to Cloudinary and written to the database.

  ---

  # Project details — video and chat

  **Video**

  - Model: Agnes Video 2.5 Flash
  - 720P, 4 to 12 seconds
  - Studio sends a text prompt
  - API also supports keyframe and reference modes
  - The server waits for Agnes, downloads the clip, then stores it

  **Chat**

  - Real NVIDIA NIM chat, streamed to the composer
  - Models come from the NVIDIA catalog
  - Attachments can include images or speech
  - Turns are saved on the conversation

  ---

  # Project details — tools and agents

  **Tools** at `/app/tools` are standalone jobs: upload, options, one result.

  Active tools include multi-reference edit, Kontext edit, structure-guided image, background removal, image describe, Puter quick image, and video from a frame.

  **Agent Studio** at `/app/agents`

  - 3D Agent World, with a 2D canvas
  - Shows the router, chat, image, and video agents
  - Planner, code, synthesis, and context roles are configured, not invoked yet

  ---

  # Project details — accounts and data

  **Accounts**

  - Email, username, password
  - Session cookie, 30-day lifetime
  - Settings, password change, session revoke, account delete
  - Optional personal NVIDIA and Agnes keys, stored encrypted

  **Database on Neon**

  - users, sessions
  - conversations, messages
  - ai_generations, assets, usage_logs
  - plans, subscriptions, credit balances
  - provider credentials

  Health check: `GET /api/health` reports API and database status.

  ---

  # What the product contains

  | Surface | Route |
  | --- | --- |
  | Landing | `/` |
  | Auth | `/login`, `/register` |
  | Studio | `/app` |
  | Agent Studio | `/app/agents` |
  | Tools | `/app/tools` |
  | Settings | `/app/settings` |

  ---

  # Stack

  | Layer | Technology |
  | --- | --- |
  | Frontend | React 19, Vite, Tailwind |
  | API | Express 5 on Node 20 |
  | Database | Neon Postgres |
  | Media | Cloudinary |
  | Models | NVIDIA NIM, Agnes, Puter |
  | Frontend host | Vercel |
  | API host | Docker on the team laptop |

  ---

  # Runtime architecture

  ```text
  Browser
    ├── Vercel     → React frontend
    └── HTTPS API  → laptop :1528
                        ├── Docker Express container
                        ├── Neon Postgres
                        ├── Cloudinary
                        └── NVIDIA / Agnes
  ```

  The frontend and the API are deployed separately.

  ---

  # AI architecture

  The studio does not call a model from the browser for Chat.  
  The API decides which agent runs, then talks to the provider.

  ```text
  User turn
      │
      ▼
  POST /api/ai/agent   (Chat mode, streamed)
      │
      ├── image or speech attached  →  Omni agent (Nemotron)
      └── otherwise                 →  Router (NVIDIA NIM)
                                          │
                    ┌──────────┬──────────┼──────────┬──────────┐
                    ▼          ▼          ▼          ▼          ▼
                  Chat       Image      Video      Code      fallback
                    │          │          │          │
                    ▼          ▼          ▼          ▼
               NVIDIA chat  Cloudinary  Agnes    NVIDIA code
                            FLUX / NIM
                            / Puter
  ```

  Image and Video modes can still call `/api/ai/generations/image` and `/video` directly.  
  Tools at `/app/tools` call `/api/ai/tools/:toolId`.

  ---

  # How agents are orchestrated

  One user turn, one agent. The router returns JSON: `SIMPLE` + one of `chat`, `image`, `video`, `code`.

  | Step | What happens |
  | --- | --- |
  | 1. Entry | Chat mode sends the thread to `POST /api/ai/agent` |
  | 2. Perception | If the turn has an image or speech, Omni answers first |
  | 3. Route | The router reads the last turns and picks one agent |
  | 4. Act | That agent calls its tool, then its provider |
  | 5. Store | Reply and media go to Neon and Cloudinary |
  | 6. Stream | The browser receives route, status, tokens, then media |

  If the router fails, the turn falls back to Chat.  
  If the user already chose Image or Video, the mode hint skips the router.

  **Not orchestrated yet:** planner, multi-step `COMPLEX` runs, synthesizer.  
  A request like “image then video” still goes to one agent, or falls back to Chat.

  ---

  # Public access

  Tailscale Funnel gives the laptop one stable HTTPS name:

  `https://desktop-d4s3nko.tail7f42f1.ts.net`

  - Teammates do not install Tailscale
  - Port `1528` stays on localhost
  - The name stays the same when the laptop changes Wi-Fi
  - The laptop must be on, with Docker running

  ---

  # What DevOps means here

  A change follows one path:

  1. Write it
  2. Review it
  3. Verify it on a clean machine
  4. Run the same app outside development mode

  `main` stays the shared branch.  
  Secrets stay on the host.

  ---

  # DevOps principles

  | Principle | How MyAILab applies it |
  | --- | --- |
  | One source of truth | GitHub, shared `main` |
  | Same app outside `npm run dev` | Backend runs as a Docker image |
  | Config outside the image | `backend/.env.local` injected at start |
  | Health is observable | `GET /api/health` |
  | Verify on a clean machine | GitHub Actions |
  | Public demo, closed box | Tailscale Funnel, no router port |

  ---

  # Methods in use — source and runtime

  | Method | Tool | Role |
  | --- | --- | --- |
  | Source control | Git + GitHub | Shared history and `main` |
  | Environment split | Dev / shared API / Vercel | Code locally, serve the team API, host the UI |
  | Containerization | Docker + Compose | Backend image, service `api` |
  | Immutable runtime | Dockerfile | Rebuild to pick up code changes |
  | Managed data | Neon | Postgres stays outside Docker |

  ---

  # Methods in use — quality and delivery

  | Method | Tool | Role |
  | --- | --- | --- |
  | Config and secrets | `.env` files | Templates committed, live values local |
  | Continuous integration | GitHub Actions | Lint, build, syntax, health, tests |
  | Code quality | SonarCloud | Scan on `main` |
  | Health checks | Compose + `/api/health` | API and database must both be ok |
  | Host automation | `post-merge` hook | `git pull` rebuilds the API container |
  | Secure publish | Tailscale Funnel | Stable HTTPS, no inbound port |
  | Frontend hosting | Vercel | Vite production build |

  ---

  # From a commit to the running API

  1. A teammate pushes to `main`
  2. GitHub CI runs lint, build, and backend checks
  3. On the host laptop: `git pull`
  4. The `post-merge` hook runs `docker compose up -d --build api`
  5. Docker builds the Linux image and replaces the container
  6. The container reads `backend/.env.local` and listens on port 3000
  7. Windows publishes that as `127.0.0.1:1528`
  8. Tailscale Funnel forwards the HTTPS name to port 1528

  A push stores the files. It does not restart the API by itself.

  ---

  # Limits of the current delivery path

  - The hook lives only on the host laptop
  - It is not in the GitHub repository
  - `git pull --rebase` does not run it
  - There is no CD workflow yet
  - A merge does not deploy until someone pulls on the host

  ---

  # Environments

  | Environment | Where | Purpose |
  | --- | --- | --- |
  | Development | Each laptop | Vite `:5173`, optional API `:3000` |
  | Shared API | Host laptop, Docker | One public API for the team |
  | Frontend production | Vercel | `myailab.vercel.app` |
  | CI | GitHub `ubuntu-latest` | Clean-machine checks |
  | Quality | SonarCloud / local SonarQube | Static analysis |

  ---

  # Ports

  | Port | Binding | Use |
  | --- | --- | --- |
  | 5173 | localhost | Vite development server |
  | 3000 | localhost or container | Express API |
  | 1528 | `127.0.0.1` only | Docker-published API for Funnel |
  | 3001 | `127.0.0.1` only | Uptime Kuma dashboard (login required) |
  | 9000 | `127.0.0.1` | Local SonarQube |

  ---

  # CI pipeline

  Workflow: `.github/workflows/ci.yml`  
  Runs on push, pull request to `main`, and manual dispatch.

  **Frontend**

  - `npm ci`
  - `npm run lint`
  - `npm run build`

  **Backend**

  - `node --check` on tracked JavaScript
  - Load `database.sql` into Postgres 16
  - Start the API and wait for `/api/health`
  - Run the Agent Studio integration test

  **SonarCloud**

  - After frontend and backend succeed
  - Only on `main`

  ---

  # What CI does not do

  - It does not deploy
  - It does not call NVIDIA or Agnes
  - It does not use Neon
  - It uses throwaway Cloudinary values
  - The test database is a local Postgres service

  CI proves the code. The laptop still runs the shared API.

  ---

  # Configuration and secrets

  The image contains code and production packages.  
  It does not contain the database URL or provider keys.

  | Item | In Git? | Live value |
  | --- | --- | --- |
  | `backend/.env.example` | Yes, empty | Template |
  | `frontend/.env.example` | Yes, empty | Template |
  | `backend/.env.local` | No | Host laptop, injected by Compose |
  | Provider keys | Must stay out of Git | `.env.local` |

  ---

  # Secret rule for the demo

  A secret never travels in:

  - the Docker image
  - CI logs
  - a screenshot
  - the Git history

  Before presenting, confirm that only empty templates are in the repository.

  ---

  # Team roles

  | Person | Role | Deliverable |
  | --- | --- | --- |
  | Wajih Ben El Adem | Git flow | Protect `main`, PR template, one review |
  | Younes Basir | Continuous integration | `ci.yml`: lint, check, build |
  | Adnane El Menouar | Laptop host, then delivery | Dockerfile, Compose, later GHCR and deploy |
  | Radouane El Asri | Quality on the pipeline | Secret scan, image scan, uptime, backup check |

  The host laptop stays plugged in on demo day.

  ---

  # In place today

  - Backend Dockerfile and Compose
  - Health check on `/api/health`
  - GitHub Actions CI
  - SonarCloud on `main`
  - Tailscale Funnel public URL
  - Vercel frontend
  - Local `post-merge` rebuild on the host laptop
  - Dependabot weekly updates, no auto-merge
  - Uptime Kuma monitoring on `localhost:3001`

  ---

  # Still in the DevOps plan

  - Frontend Docker image and Caddy proxy
  - cloudflared tunnel in Compose
  - GHCR images tagged by commit SHA
  - CD with a self-hosted runner
  - Gitleaks, Trivy

  `DEVOPS.md` was written before Docker and CI landed.  
  The live setup is already past that first draft.

  ---

  # Demo script

  1. Landing and studio — one thread, three modes
  2. GitHub repository — [https://github.com/younes0basir/MyAILab](https://github.com/younes0basir/MyAILab)
  3. A green CI run — lint, build, health, Agent Studio test
  4. `docker compose ps` — the API runs as a container
  5. `/api/health` — API and Neon both report ok
  6. Public HTTPS URL — the class opens the API without an IP

  ---

  # Closing

  MyAILab is a creative studio.

  The DevOps work is to make that studio reproducible:

  - one repository
  - one containerized API
  - one health check
  - one public name the class can open

  ---

  # Thank you

  Questions

  **MyAILab**

  - Younes Basir
  - Adnane El Menouar
  - Wajih Ben El Adem
  - Radouane El Asri

  **Repository:** [https://github.com/younes0basir/MyAILab](https://github.com/younes0basir/MyAILab)
