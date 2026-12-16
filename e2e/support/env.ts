/** Where the e2e servers listen; shared by playwright.config.ts and the journeys. */
export const API_PORT = 8080;
export const APP_PORT = 5173;
export const API_URL = `http://127.0.0.1:${API_PORT}`;
// localhost, not 127.0.0.1: ClimbAPI's CORS allows http://localhost:5173.
export const APP_URL = `http://localhost:${APP_PORT}`;

/** The throwaway database ClimbAPI runs against, as SQLAlchemy names it. */
export function e2eDatabaseUrl(): string {
  const url = process.env.E2E_DATABASE_URL;
  if (!url) {
    throw new Error(
      "Set E2E_DATABASE_URL to a migrated throwaway Postgres (see playwright.config.ts)."
    );
  }
  return url;
}
