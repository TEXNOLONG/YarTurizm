import { drizzle } from "drizzle-orm/libsql";
import { createClient } from "@libsql/client";
import * as schema from "./schema";
import path from "node:path";
import { existsSync } from "node:fs";

function resolveSqliteUrl(): string {
  const env = process.env.SQLITE_URL ?? process.env.DATABASE_URL;
  if (env && !env.startsWith("postgres://") && !env.startsWith("postgresql://")) {
    if (env.startsWith("file:") || env.startsWith("libsql:") || env.startsWith("http")) return env;
    return `file:${path.resolve(env)}`;
  }

  const candidates = [
    path.resolve(process.cwd(), "morizo.db"),
    path.resolve(process.cwd(), "../morizo.db"),
    path.resolve(process.cwd(), "../../morizo.db"),
    path.resolve(process.cwd(), "../../../morizo.db"),
    "/home/runner/workspace/morizo.db",
  ];

  for (const c of candidates) {
    if (existsSync(c)) return `file:${c}`;
  }

  return `file:${candidates[0]}`;
}

const url = resolveSqliteUrl();
const client = createClient({ url });
export const db = drizzle(client, { schema });
export * from "./schema";
