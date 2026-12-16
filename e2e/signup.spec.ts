import { expect, test } from "@playwright/test";
import { uniqueUsername } from "./support/users";

test("a new climber signs up and lands logged in on the profile @regression", async ({ page }) => {
  const username = uniqueUsername("signup");

  await page.goto("/register");
  await page.getByLabel("Användarnamn", { exact: true }).fill(username);
  await page.getByLabel("Lösenord", { exact: true }).fill("secret123");
  await page.getByLabel("E-post", { exact: true }).fill(`${username}@example.com`);
  await page.getByLabel("Förnamn", { exact: true }).fill("Erik");
  await page.getByLabel("Efternamn", { exact: true }).fill("Endtoend");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Registrera dig" }).click();

  await expect(page).toHaveURL(/\/profile$/);
  await expect(page.getByRole("button", { name: `Logga ut ${username}` })).toBeVisible();
});
