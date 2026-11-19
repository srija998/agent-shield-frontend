# 🛡️ AgentShield — Frontend

**Crash-test any AI agent before deployment.** This repo is the AgentShield **UI** (Next.js App
Router + TypeScript + Tailwind). All the testing work — scenario generation, fault injection,
judging, explain + fix — happens in the backend, which lives in its own repo,
**agent-shield-backend**. The UI talks to it over HTTP only (`app/lib/api.ts`).

## Prerequisites
- Node 18+.
- The AgentShield backend running (default `http://localhost:8100`) — see the
  agent-shield-backend README (`./run_all.sh` there starts the API, worker and sample agents).

## Setup & run
```bash
npm install
npm run dev          # http://localhost:3100
```

## Configuration (environment variables, read at runtime)
Nothing environment-specific is baked into the build: the server reads these when it
**starts** and passes them to the browser (`app/lib/runtime-config.ts`, injected by
`app/layout.tsx`). So one image works everywhere — in Kubernetes set them in a ConfigMap.

| Variable | Required | What |
|----------|----------|------|
| `API_URL` | yes | the AgentShield backend, as the **browser** reaches it |
| `DEFAULT_AGENT_URL` | no | prefill the Connect form's endpoint |
| `DEFAULT_AGENT_NAME` | no | prefill the Connect form's agent name |
| `PORT` / `HOSTNAME` | no | where the server listens (Docker image: `3100` / `0.0.0.0`) |

`npm run dev` loads local values from `.env.development` (committed: the backend on
`:8100`, the sample agent prefilled). For a local `npm run start`, put them in `.env.local`
(see `.env.example`). The backend must allow this frontend's URL in its
`CORS_ALLOWED_ORIGINS`.

Other scripts: `npm run build` · `npm run start` (production server on `:3100`) · `npm run lint`.

## Tests
| Command | What |
|---------|------|
| `npm test` | **Vitest** unit + component tests (`app/**/*.test.ts(x)`, jsdom + Testing Library). No server or backend needed. |
| `npm run test:watch` | the same, re-running on save |
| `npm run test:e2e` | **Playwright** browser tests (`e2e/`). Starts its own `next dev` on `:3101` with a fake backend URL and intercepts every API call — no backend needed. |
| `npm run test:e2e:ui` | the same, in Playwright's interactive UI |

First time only, install Playwright's browser: `npx playwright install chromium`.

End-to-end tests are env-driven:
- `PLAYWRIGHT_BASE_URL=http://localhost:3100` — test an already-running frontend (e.g. Docker)
  instead of starting one. The mocked specs are skipped in this mode.
- `E2E_LIVE=1` — also run the `@live` specs, which use the real backend that frontend points at
  (read-only: they list agents and check `/ready`, never start a run):
  `E2E_LIVE=1 PLAYWRIGHT_BASE_URL=http://localhost:3100 npm run test:e2e`
- `E2E_PORT` — port for the self-started frontend (default `3101`).

Tests aren't part of the Docker image (`.dockerignore`).

### Docker
```bash
docker compose up --build    # http://localhost:3100
```
Start the backend first. The image is a **multi-stage production build** (~260 MB): it runs
`next build` and ships only Next.js's standalone server (`output: "standalone"` in
`next.config.ts`), running as the unprivileged `node` user — not the dev server.

`API_URL` is used by the browser, so it must be an address reachable from your machine (the
backend's published port), not a Docker service name. It's read at container start — change
it with `API_URL=http://host:port docker compose up -d`, no rebuild.

## Pages
The user path is `/` → `/test` → `/start` → `/dashboard` (directly, or via `/existing-agent`).

- `/` — landing page.
- `/test` — pick the kind of agent to crash-test: **chat** or **voice**. Carried forward as
  `?modality=chat|voice`.
- `/start` — choose **Connect Your AI Agent** or **Existing Agent Testing**.
- `/dashboard` — **Connect Your AI Agent**: endpoint, auth, Advanced settings / voice protocol,
  Agent Knowledge, verify, generate and review test cases, run, and the reliability report
  (with Explain + suggested fix for failures).
- `/existing-agent` — **Existing Agent Testing**: pick saved customer-agent combinations and
  reuse their stored test cases; hands off to `/dashboard`.
- `/flows` — flow-based testing (opened from the dashboard): upload a flow, see its structure,
  plan scenarios, and edit/run their scripts, including interrupt scripts.

Comments in `app/lib/api.ts` that mention `backend/...` paths refer to files in the
agent-shield-backend repo.
