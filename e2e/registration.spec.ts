import { expect, test } from "@playwright/test";
import { createCompetition, localDate, signUp, signUpAdmin } from "./support/api";
import { logIn } from "./support/ui";

test("a climber registers for a competition and sees the registration @regression", async ({
  page,
  request,
}) => {
  const admin = await signUpAdmin(request, "registration-admin");
  const competition = await createCompetition(request, admin, localDate(7));
  const climber = await signUp(request, "registration");

  await logIn(page, climber);
  await page.getByRole("menuitem", { name: "Anmälan" }).click();

  const entry = page.getByRole("listitem").filter({ hasText: competition.name });
  await entry.getByRole("button", { name: "Anmäl dig" }).click();
  await page.getByRole("button", { name: "Bekräfta" }).click();
  await expect(page.getByText("Du är nu anmäld!")).toBeVisible();

  await expect(entry.getByText("Väntar på godkännande")).toBeVisible();
  await page.reload();
  await expect(entry.getByText("Väntar på godkännande")).toBeVisible();
});
