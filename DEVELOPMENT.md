# MyAILab — project and development

MyAILab is a studio for chat, image generation, and short video. One account holds the conversation and the media. The team is Wajih, Younes, Adnane, and Radouane.

The shared API runs on one Windows laptop. Teammates run the frontend on their own computers and call that API over a fixed public address.

## Stack

| Part | What it is |
| --- | --- |
| Frontend | React and Vite. Dev server on port 5173. |
| Backend | Express 5 on Node 20. Health check: `GET /api/health`. |
| Database | Neon Postgres. The connection string lives in `backend/.env.local`. |
| Media and models | Cloudinary for files. NVIDIA NIM for chat and images. Agnes for video. |

The database is not a container. Docker runs the API and Uptime Kuma.

## How we develop

The GitHub repository is `https://github.com/younes0basir/MyAILab.git`. Work lands on `main`.

Each person clones the repo and runs the frontend locally:

```bat
cd frontend
npm run dev
```

The page is `http://localhost:5173`. Vite sends `/api` to the shared API. That address is `https://desktop-d4s3nko.tail7f42f1.ts.net`. It is stored in `frontend/.env.development.local` as `VITE_DEV_API_ORIGIN`. `VITE_API_URL` stays empty so the browser keeps calling `/api` on the Vite server.

`setup-env.bat` sits in the repo root and is not committed. A teammate copies it into their clone and runs:

```bat
setup-env.bat
```

The script rewrites the local frontend env files and `backend/.env.local`. Secrets stay out of Git.

Coding the API on a personal machine can still use `npm run dev` inside `backend` on port 3000. The shared server the team calls is the Docker container.

## From a push to the running API

1. A teammate pushes commits to `main`.
2. On the laptop that hosts Docker, someone runs `git pull` in `C:\Users\ken\Documents\GitHubl\MyAILab`. Git updates the Windows folder.
3. The `post-merge` hook in `.git/hooks/post-merge` then runs `docker compose up -d --build api`.
4. Docker builds a Linux image from the `backend` folder and replaces the container `myailab-api-1`.
5. The container reads `backend/.env.local` and listens on port 3000. Docker publishes that as `127.0.0.1:1528` on Windows.
6. Tailscale Funnel forwards `https://desktop-d4s3nko.tail7f42f1.ts.net` to port 1528.

A pull that is already up to date does not rebuild. `git pull --rebase` does not run this hook. The hook exists only on the host laptop. It is not in the GitHub repository.

The public name stays the same when the laptop changes Wi-Fi. The laptop must be on, and Docker Desktop must be running.

## DevOps tools

**Git and GitHub.** Source control and the shared `main` branch. A push stores the new files on GitHub. It does not, by itself, restart the API.

**Docker Desktop and Compose.** Docker Desktop runs the engine. `docker-compose.yml` describes the `api` service (build `backend`, inject `backend/.env.local`, publish `127.0.0.1:1528`, restart unless stopped) and the `uptime-kuma` service (dashboard on `127.0.0.1:3001`, persistent volume `uptime_kuma_data`). `docker compose up -d --build api` deploys the API; `docker compose up -d --build` starts the API and monitoring.

**Backend image.** `backend/Dockerfile` starts from `node:20-bookworm-slim`, installs production npm dependencies, and runs `node index.js`. The image contains a copy of the backend at build time. Editing files on Windows does not change the running container until the next build.

**Neon.** Managed Postgres for production data. Accounts, sessions, conversations, and generations are stored there. Wiping users does not remove plans, providers, models, or system settings.

**Tailscale Funnel.** Gives the laptop one stable HTTPS name and sends public traffic to `127.0.0.1:1528`. Teammates do not install Tailscale. They call the HTTPS address.

**Environment files and `setup-env.bat`.** `backend/.env.local` holds `DATABASE_URL` and the provider keys. Frontend env files hold only the API origin. `.gitignore` excludes those files and `setup-env.bat`. The batch file is passed directly to teammates.

**Git `post-merge` hook.** Local automation on the host laptop. After a pull that brings new commits, it rebuilds and restarts the API container.

**Health check.** Compose asks the container for `GET /api/health`. A healthy response has `"status":"ok"` and a database status of `"ok"`.

**Uptime Kuma.** Monitoring dashboard at `http://localhost:3001`, bound to localhost. On first launch, complete the Setup Database wizard (choose SQLite) and create an admin account; the dashboard then requires a login. It checks the internal API (`http://api:3000/api/health`), the public API through Tailscale Funnel, and the Vercel frontend every 60 seconds. Its SQLite history lives in the `myailab_uptime_kuma_data` volume.

**Dependabot.** `.github/dependabot.yml` opens weekly pull requests for npm dependencies in `frontend/` and `backend/`, GitHub Actions, the backend Docker image, and Compose images. Pull requests run through the existing CI and are merged manually; auto-merge is disabled.
