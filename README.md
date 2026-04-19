# CareQueue Live

> Real-time patient concierge system — lightweight serverless WebSocket backend with a static Next.js frontend.

## Overview

CareQueue Live implements a simple real-time queue and triage system for patients and staff. It uses:

- An AWS Serverless WebSocket backend (Lambda + API Gateway) to handle real-time messages and broadcasting.
- DynamoDB to persist active connections and queue sessions (with TTL cleanup).
- A static Next.js frontend (export) for patient intake and staff dashboard.
- A small shared TypeScript package for message contracts, models, and constants.

The repo is a pnpm monorepo with three packages:

- `packages/backend` — serverless WebSocket Lambda handlers and DynamoDB logic ([serverless.yml](packages/backend/serverless.yml)).
- `packages/frontend` — Next.js UI, exported as static files ([next.config.js](packages/frontend/next.config.js)).
- `packages/shared` — shared message contracts, types, and constants ([packages/shared/src/messages.ts](packages/shared/src/messages.ts)).

## Architecture (high level)

- Clients (patients or staff) open a WebSocket to API Gateway.
- Backend Lambda functions are triggered by WebSocket routes (actions): `registerClient`, `submitIntake`, `updateStatus`, `requestQueueSnapshot`, `ping`, etc.
- DynamoDB tables:
  - Connections table: stores connection metadata (role, department, TTL).
  - Queue sessions table: stores patient sessions; has a GSI (`department-triage-index`) ordering by triage sort key.
- The backend uses the API Gateway Management API to `postToConnection` and to `broadcast` updates.

Simple flow for a patient intake:

1. Client connects → `$connect` handler stores the connection.
2. Client sends `registerClient` with role=`patient` and department.
3. Client submits `submitIntake` with patient info → backend computes a `triageScore`, persists a session, replies to the submitter with `intakeAccepted`, and broadcasts a `queueUpdated` to all staff in that department.

See key handlers:

- [packages/backend/src/handlers/connect.ts](packages/backend/src/handlers/connect.ts)
- [packages/backend/src/handlers/registerClient.ts](packages/backend/src/handlers/registerClient.ts)
- [packages/backend/src/handlers/submitIntake.ts](packages/backend/src/handlers/submitIntake.ts)
- [packages/backend/src/handlers/requestQueueSnapshot.ts](packages/backend/src/handlers/requestQueueSnapshot.ts)

Core backend utilities:

- DynamoDB helpers: [packages/backend/src/lib/dynamo.ts](packages/backend/src/lib/dynamo.ts)
- WebSocket helpers (postToConnection, broadcast): [packages/backend/src/lib/ws.ts](packages/backend/src/lib/ws.ts)
- Queue view helpers: [packages/backend/src/lib/queue.ts](packages/backend/src/lib/queue.ts)

Shared contracts:

- Message definitions: [packages/shared/src/messages.ts](packages/shared/src/messages.ts)
- Models (DynamoDB record shapes): [packages/shared/src/models.ts](packages/shared/src/models.ts)
- Constants: [packages/shared/src/constants.ts](packages/shared/src/constants.ts)

## Tech stack

- Node.js >= 20
- pnpm >= 9 (monorepo)
- Backend: Serverless Framework + AWS Lambda + API Gateway WebSockets
- Storage: DynamoDB (PAY_PER_REQUEST, TTL enabled)
- Frontend: Next.js (static export) + MUI for components
- Shared: TypeScript types and contracts

## Quick start (development)

Prerequisites:

- Node.js 20+
- pnpm 9+ (use Corepack: `corepack enable && corepack prepare pnpm@latest --activate`)

Install dependencies from the repo root:

```bash
pnpm install
```

Run the backend (Serverless Offline) and frontend in separate terminals:

Terminal 1 — backend (local websocket emulation):

```bash
pnpm dev:backend
```

Terminal 2 — frontend:

```bash
pnpm dev:frontend
```

Notes:

- The frontend uses `NEXT_PUBLIC_WS_URL` to connect to the WebSocket API (set in `packages/frontend/.env.local` when targeting deployed backend). When running locally against Serverless Offline, check the serverless offline output for a local WebSocket URL.
- The frontend hook that manages the WebSocket connection is at [packages/frontend/src/hooks/useQueue.ts](packages/frontend/src/hooks/useQueue.ts).

## Build & deploy

Build everything:

```bash
pnpm build
```

Deploy the backend (CloudFormation via Serverless):

```bash
pnpm deploy:backend
```

This runs `pnpm build:shared` and then `serverless deploy --stage dev` from `packages/backend`. After deploy, Serverless prints the WebSocket endpoint (example `wss://<id>.execute-api.<region>.amazonaws.com/dev`).

Retrieve the WebSocket endpoint later with:

```bash
# from packages/backend
npx serverless info --stage dev
```

Or via AWS CLI (CloudFormation outputs):

```bash
aws cloudformation describe-stacks --stack-name carequeue-live-dev --query "Stacks[0].Outputs[?OutputKey=='WebSocketApiUrl'].OutputValue" --output text
```

Set `NEXT_PUBLIC_WS_URL` in `packages/frontend/.env.local` to the `wss://...` URL, then export the frontend:

```bash
pnpm build:frontend:static
```

The static export will be in `packages/frontend/out/` and can be served from S3, Vercel, or any static host.

## Environment variables and secrets

- The backend `serverless.yml` injects table names and a `WEBSOCKET_ENDPOINT` output into Lambdas. For local dev with `serverless offline`, credentials use your AWS CLI config.
- The frontend needs `NEXT_PUBLIC_WS_URL` (WebSocket URL) in `packages/frontend/.env.local` when connecting to a deployed API Gateway.

## Testing & debugging

- Use `wscat` to exercise the WebSocket API:
```bash
wscat -c wss://<your-id>.execute-api.<region>.amazonaws.com/dev
> {"action":"registerClient","payload":{"role":"patient"}}
```
- Server logs are available in CloudWatch after deployment. Locally, `serverless offline` prints logs to your terminal.

## Important implementation notes

- Triage scoring: implemented in `packages/backend/src/lib/triage.ts` (used by `submitIntake`). The `triageSort` key is designed so that higher triage scores sort first in the GSI.
- Queue snapshots: `requestQueueSnapshot` queries the `department-triage-index` GSI and returns `QueueEntryView[]` via `toQueueEntryViews`.
- TTLs: both connections and sessions use a 24-hour TTL to auto-expire stale items.
- Broadcasts: the `broadcast` helper sends updates to department connections and removes stale (410) connections automatically.

## Useful files

- Serverless config: [packages/backend/serverless.yml](packages/backend/serverless.yml)
- Backend handlers: [packages/backend/src/handlers](packages/backend/src/handlers)
- Frontend WebSocket hook: [packages/frontend/src/hooks/useQueue.ts](packages/frontend/src/hooks/useQueue.ts)
- Queue UI panel: [packages/frontend/src/components/QueuePanel.tsx](packages/frontend/src/components/QueuePanel.tsx)
- Shared messages & models: [packages/shared/src/messages.ts](packages/shared/src/messages.ts), [packages/shared/src/models.ts](packages/shared/src/models.ts)

## Security & production considerations

- Authentication: the current codebase contains no auth. For production, protect WebSocket routes (e.g., with IAM auth, custom JWT verification, or Cognito) and validate client permissions.
- Rate limits & throttling: API Gateway has limits; consider usage patterns and add protections against abusive clients.
- Monitoring: enable structured logging (CloudWatch) and consider X-Ray or other tracing for deeper insight.
- Secrets: never store AWS credentials in repo. Use IAM roles and least-privilege deployer user.