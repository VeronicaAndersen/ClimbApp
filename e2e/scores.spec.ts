import { expect, test } from "@playwright/test";
import { createCompetition, localDate, registerApproved, signUp, signUpAdmin } from "./support/api";
import { logIn } from "./support/ui";

test("a climber saves scores on competition day and they survive a reload @regression", async ({
  page,
  request,
}) => {
  const admin = await signUpAdmin(request, "scores-admin");
  const competition = await createCompetition(request, admin, localDate());
  const climber = await signUp(request, "scores");
  await registerApproved(request, admin, climber, competition);

  // "Mina poäng" is the profile's first view.
  await logIn(page, climber);
  await expect(page.getByRole("heading", { name: competition.name })).toBeVisible();

  // The card's id is the app's own; each card repeats the same field labels.
  const problem = page.locator("#problem-card-1");
  await problem.getByRole("spinbutton", { name: "Antal försök" }).fill("3");
  await problem.getByRole("spinbutton", { name: "Bonus" }).fill("1");
  await problem.getByRole("spinbutton", { name: "Topp" }).fill("2");

  const saved = page.waitForResponse(
    (res) => res.request().method() === "PUT" && res.url().includes("/problems/1/score")
  );
  await problem.getByRole("button", { name: `Spara försök för ${climber.username}` }).click();
  expect((await saved).ok()).toBe(true);

  await page.reload();
  await expect(problem.getByText("B1T2")).toBeVisible();
  await expect(problem.getByRole("spinbutton", { name: "Antal försök" })).toHaveValue("3");
  await expect(problem.getByRole("spinbutton", { name: "Bonus" })).toHaveValue("1");
  await expect(problem.getByRole("spinbutton", { name: "Topp" })).toHaveValue("2");
});
