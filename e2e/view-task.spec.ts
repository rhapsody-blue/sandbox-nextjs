import { expect, test } from "@playwright/test";
import { signIn } from "./support/auth";
import { resetDatabase, seedTask } from "./support/db";

test.beforeEach(async ({ context }) => {
  await resetDatabase();
  await signIn(context);
});

test("shows all task information and actions", async ({ page }) => {
  const id = await seedTask({
    title: "Detailed task",
    description: "Line one\nLine two",
    status: "IN_PROGRESS",
  });

  await page.goto(`/tasks/${id}`);

  await expect(page.getByRole("heading", { name: "Detailed task" })).toBeVisible();
  await expect(page.getByText(/Line one\s+Line two/)).toBeVisible();
  await expect(page.getByText("In progress")).toBeVisible();
  await expect(page.getByRole("link", { name: "Edit task" })).toHaveAttribute(
    "href",
    `/tasks/${id}/edit`
  );
  await expect(page.getByRole("button", { name: "Delete Detailed task" })).toBeVisible();
});

test("shows a placeholder when the task has no description", async ({ page }) => {
  const id = await seedTask({ title: "No description" });

  await page.goto(`/tasks/${id}`);

  await expect(page.getByText("No description has been added.")).toBeVisible();
});

test("goes back to the task list", async ({ page }) => {
  const id = await seedTask({ title: "Return trip" });

  await page.goto(`/tasks/${id}`);
  await page.getByRole("link", { name: "Back to tasks" }).click();

  await expect(page).toHaveURL("/");
  await expect(page.getByRole("link", { name: /Return trip/ })).toBeVisible();
});
