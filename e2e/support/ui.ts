import { expect, type Page } from "@playwright/test";
import type { Account } from "./api";

/** Logs in through the login page and waits for the profile. */
export async function logIn(page: Page, account: Account): Promise<void> {
  await page.goto("/");
  await page.getByLabel("Användarnamn", { exact: true }).fill(account.username);
  await page.getByLabel("Lösenord", { exact: true }).fill(account.password);
  await page.getByRole("button", { name: "Logga in" }).click();
  await expect(page).toHaveURL(/\/profile$/);
  await expect(page.getByRole("button", { name: `Logga ut ${account.username}` })).toBeVisible();
}
