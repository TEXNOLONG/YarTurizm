#!/bin/bash
set -e
pnpm install --frozen-lockfile
SQLITE_URL=file:/home/runner/workspace/morizo.db pnpm --filter @workspace/db run push
