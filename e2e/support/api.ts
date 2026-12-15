/**
 * Arranges journey state straight through ClimbAPI (and, for admin rights,
 * the test database), so each journey drives only the UI it is about.
 */
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { expect, type APIRequestContext } from "@playwright/test";
import { API_URL, e2eDatabaseUrl } from "./env";
import { uniqueUsername } from "./users";

const API = `${API_URL}/api/v1`;

export const PASSWORD = "secret123";

export interface Account {
  id: number;
  username: string;
  password: string;
  firstname: string;
  lastname: string;
  token: string;
}

export interface Competition {
  id: number;
  name: string;
  comp_date: string;
}

const auth = (account: Account) => ({ Authorization: `Bearer ${account.token}` });

/** Signs up a climber with a complete profile, so the profile page opens straight away. */
export async function signUp(
  request: APIRequestContext,
  journey: string,
  name: { firstname: string; lastname: string } = { firstname: "Erik", lastname: "Endtoend" }
): Promise<Account> {
  const username = uniqueUsername(journey);
  const res = await request.post(`${API}/auth/signup`, {
    data: { username, password: PASSWORD, email: `${username}@example.com`, ...name },
  });
  expect(res.status(), await res.text()).toBe(201);
  const body = await res.json();
  return { id: body.climber.id, username, password: PASSWORD, token: body.access_token, ...name };
}

/**
 * Gives the account admin rights the way ClimbAPI's own tests do: by setting
 * user_scope in the database. ClimbAPI reads the scope on every request, so
 * the account's token picks it up at once. Needs psql on the PATH.
 */
export function promoteToAdmin(account: Account): void {
  // psql takes a libpq URL, not SQLAlchemy's driver-qualified one.
  const url = e2eDatabaseUrl().replace(/^postgresql\+asyncpg:/, "postgresql:");
  const out = execFileSync(
    "psql",
    [url, "--no-psqlrc", "-v", "ON_ERROR_STOP=1", "-v", `username=${account.username}`],
    { input: "UPDATE climber SET user_scope = 'admin' WHERE username = :'username';\n" }
  ).toString();
  expect(out).toContain("UPDATE 1");
}

/** An admin account, for journeys that need one. */
export async function signUpAdmin(request: APIRequestContext, journey: string): Promise<Account> {
  const admin = await signUp(request, journey, { firstname: "Ada", lastname: "Admin" });
  promoteToAdmin(admin);
  return admin;
}

/** Today's date, or one some days away, as YYYY-MM-DD in local time (as the app reads it). */
export function localDate(daysFromToday = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromToday);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Creates a season and a final in it, as the admin. */
export async function createCompetition(
  request: APIRequestContext,
  admin: Account,
  compDate: string
): Promise<Competition> {
  const suffix = randomUUID().slice(0, 8);
  const season = await request.post(`${API}/season`, {
    headers: auth(admin),
    data: { name: `E2E season ${suffix}`, year: new Date().getFullYear() },
  });
  expect(season.status(), await season.text()).toBe(201);

  const comp = await request.post(`${API}/competition`, {
    headers: auth(admin),
    data: {
      name: `E2E final ${suffix}`,
      comp_type: "FINAL",
      comp_date: compDate,
      season_id: (await season.json()).id,
    },
  });
  expect(comp.status(), await comp.text()).toBe(201);
  return comp.json();
}

/** Registers the climber for the competition and has the admin approve it. */
export async function registerApproved(
  request: APIRequestContext,
  admin: Account,
  climber: Account,
  competition: Competition,
  level = 1
): Promise<void> {
  const reg = await request.post(`${API}/competition/${competition.id}/register`, {
    headers: auth(climber),
    data: { level },
  });
  expect(reg.status(), await reg.text()).toBe(201);

  const approval = await request.patch(
    `${API}/competition/${competition.id}/registration/${climber.id}`,
    { headers: auth(admin), data: { approved: true } }
  );
  expect(approval.status(), await approval.text()).toBe(200);
}
