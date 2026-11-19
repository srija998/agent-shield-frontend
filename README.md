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

The backend URL defaults to `http://localhost:8100`. To point at a different one, copy
`.env.example` to `.env.local` and set `NEXT_PUBLIC_API_URL`.

Other scripts: `npm run build` · `npm run start` (production server on `:3100`) · `npm run lint`.

### Docker
```bash
docker compose up --build    # http://localhost:3100
```
Start the backend first. `NEXT_PUBLIC_API_URL` is read by the browser, so it must be an address
reachable from your machine (the backend's published port), not a Docker service name.

## Pages
- `/` — landing page.
- `/start` — choose how to test.
- `/dashboard` — **Connect Your AI Agent**: endpoint, auth, Agent Knowledge, verify, generate
  and review test cases, run.
- `/existing-agent` — **Existing Agent Testing**: reuse a connected agent's stored test cases.
- `/flows` — flow-based testing.
- `/test` — run progress and the reliability report (with Explain + suggested fix for failures).

Comments in `app/lib/api.ts` that mention `backend/...` paths refer to files in the
agent-shield-backend repo.
