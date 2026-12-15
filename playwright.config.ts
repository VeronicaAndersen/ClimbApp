/**
 * End-to-end journeys: the real app in a browser against a real ClimbAPI.
 *
 * Needs a throwaway Postgres with ClimbAPI's migrations applied, and a
 * ClimbAPI checkout next to this repo (or CLIMBAPI_DIR). For example:
 *
 *   createdb -h localhost climbapp_e2e
 *   (cd ../ClimbAPI && DATABASE_URL='postgres://<user>@localhost/climbapp_e2e?sslmode=disable' \
 *     dbmate --migrations-dir db/migrations --no-dump-schema up)
 *   E2E_DATABASE_URL='postgresql+asyncpg://<user>@localhost/climbapp_e2e' npm run test:e2e
 *
 * Never point E2E_DATABASE_URL at a real database: the journeys create
 * accounts and competitions in it.
 */
import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

const API_PORT = 8080;
const APP_PORT = 5173;
const API_URL = `http://127.0.0.1:${API_PORT}`;
// localhost, not 127.0.0.1: ClimbAPI's CORS allows http://localhost:5173.
const APP_URL = `http://localhost:${APP_PORT}`;

const databaseUrl = process.env.E2E_DATABASE_URL;
if (!databaseUrl) {
  throw new Error(
    "Set E2E_DATABASE_URL to a migrated throwaway Postgres (see playwright.config.ts)."
  );
}

const climbApiDir = path.resolve(import.meta.dirname, process.env.CLIMBAPI_DIR ?? "../ClimbAPI");

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: APP_URL,
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: `${process.env.E2E_PYTHON ?? "python"} -m uvicorn main:app --host 127.0.0.1 --port ${API_PORT}`,
      cwd: climbApiDir,
      url: `${API_URL}/docs`,
      // Never reuse: a server already on the port may be wired to a real database.
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        ASYNC_DATABASE_URL: databaseUrl,
        JWT_SECRET: "e2e-jwt-secret-at-least-32-bytes!!",
        // Same fast hashing as ClimbAPI's test suite.
        ARGON2_TIME_COST: "1",
        ARGON2_MEMORY_KIB: "8",
        ARGON2_PARALLELISM: "1",
        // Every journey signs up from 127.0.0.1; the default 5/minute would 429.
        RATE_LIMIT_SIGNUP: "1000/minute",
      },
    },
    {
      command: `npm run dev -- --port ${APP_PORT} --strictPort`,
      url: APP_URL,
      reuseExistingServer: false,
      timeout: 60_000,
      // Overrides any VITE_REACT_APP_API_URL from .env files.
      env: { VITE_REACT_APP_API_URL: `${API_URL}/api/v1` },
    },
  ],
});
