# MORIZO — городские квесты для подростков

Web application for city quests aimed at teenagers (14–17): quest catalog, team play, author editor with Mistral AI validation, 3D avatars, and admin panel.

## Stack

- **Frontend:** React 19 + Vite 7 + TailwindCSS v4 + Wouter + TanStack Query + Framer Motion + Three.js (`@react-three/fiber`)
- **Backend:** Express 5, embedded in the Vite dev server via a custom API plugin
- **DB:** SQLite via `@libsql/client` + Drizzle ORM
- **AI:** Mistral AI (`mistral-small-latest`) — optional; falls back to built-in heuristics without a key

## Monorepo layout

```
artifacts/
  morizo/         # frontend (React + Vite), also hosts the API plugin
  api-server/     # Express routes
lib/
  db/             # Drizzle schema + SQLite client
  api-zod/        # generated DTOs (orval)
  api-client-react/ # generated React Query hooks
```

## How to run

The workflow `Start application` runs:
```
PORT=5000 BASE_PATH=/ SQLITE_URL=file:/home/runner/workspace/morizo.db pnpm --filter @workspace/morizo run dev
```

On first run the server seeds demo data automatically (7 users, 13 quests, etc.).

## Environment variables

| Variable | Required | Notes |
|---|---|---|
| `PORT` | ✅ | Set to `5000` in the workflow |
| `BASE_PATH` | ✅ | Set to `/` |
| `SQLITE_URL` | ✅ | Path to the SQLite database file |
| `SESSION_SECRET` | ✅ | Already configured as a secret |
| `MISTRAL_API_KEY` | ❌ | Optional — enables AI quest validation |

## DB schema changes

```bash
SQLITE_URL=file:/home/runner/workspace/morizo.db pnpm --filter @workspace/db run push
```

## Notes

- `tar` is overridden to `7.5.20` in `pnpm-workspace.yaml` (the previously locked version 7.5.15 was blocked by the Replit package firewall).

## User preferences
