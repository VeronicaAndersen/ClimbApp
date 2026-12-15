import { expect, test } from "@playwright/test";
import { createCompetition, localDate, registerApproved, signUp, signUpAdmin } from "./support/api";
import { logIn } from "./support/ui";

test("an admin draws a tombola winner among approved climbers @regression", async ({
  page,
  request,
}) => {
  const admin = await signUpAdmin(request, "tombola-admin");
  const competition = await createCompetition(request, admin, localDate());
  const climber = await signUp(request, "tombola", { firstname: "Tilda", lastname: "Tombola" });
  await registerApproved(request, admin, climber, competition);

  await logIn(page, admin);
  await page.getByRole("menuitem", { name: "Tombola" }).click();
  await expect(page).toHaveURL(/\/tombola$/);

  await page
    .getByLabel("Tävling")
    .selectOption({ label: `${competition.name} (${competition.comp_date})` });
  await page.getByRole("button", { name: "Dra vinnare" }).click();

  // The only approved climber is the only possible winner.
  await expect(page.getByText("Vinnare #1")).toBeVisible();
  await expect(page.getByText("Tilda Tombola").first()).toBeVisible();
});
