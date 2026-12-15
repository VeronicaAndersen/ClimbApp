import { expect, test } from "@playwright/test";
import { signUp } from "./support/api";
import { logIn } from "./support/ui";

test("a wrong password is refused, the right one logs in @regression", async ({
  page,
  request,
}) => {
  const climber = await signUp(request, "login");

  await page.goto("/");
  await page.getByLabel("Användarnamn", { exact: true }).fill(climber.username);
  await page.getByLabel("Lösenord", { exact: true }).fill("not-the-password");
  await page.getByRole("button", { name: "Logga in" }).click();

  await expect(page.getByText("Felaktigt användarnamn eller lösenord.")).toBeVisible();
  await expect(page).toHaveURL(/\/$/);

  await logIn(page, climber);
});
