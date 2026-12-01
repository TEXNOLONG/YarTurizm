import { defineConfig } from "drizzle-kit";
import path from "path";
import { existsSync } from "fs";

function resolveSqliteUrl(): string {
  const env = process.env.SQLITE_URL ?? process.env.DATABASE_URL;
  if (env && !env.startsWith("postgres://") && !env.startsWith("postgresql://")) {
    if (env.startsWith("file:") || env.startsWith("libsql:")) return env;
    return `file:${path.resolve(env)}`;
  }

  const candidates = [
    "/home/runner/workspace/morizo.db",
    path.resolve(__dirname, "../../morizo.db"),
    path.resolve(process.cwd(), "morizo.db"),
  ];

  for (const c of candidates) {
    if (existsSync(c)) return `file:${c}`;
  }

  return `file:${candidates[0]}`;
}

export default defineConfig({
  schema: path.join(__dirname, "./src/schema/index.ts"),
  dialect: "sqlite",
  dbCredentials: { url: resolveSqliteUrl() },
});
