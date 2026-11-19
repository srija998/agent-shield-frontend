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
Start the backend first. The image is a **multi-stage production build** (~260 MB): it runs
`next build` and ships only Next.js's standalone server (`output: "standalone"` in
`next.config.ts`), running as the unprivileged `node` user — not the dev server.

`NEXT_PUBLIC_API_URL` is read by the browser, so it must be an address reachable from your
machine (the backend's published port), not a Docker service name. Next.js bakes it in at
**build** time, so it's a build arg: to point at a different backend, set it and rebuild —
`NEXT_PUBLIC_API_URL=http://host:port docker compose up --build`.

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
