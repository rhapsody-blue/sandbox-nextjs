import { expect, test } from "@playwright/test";
import { signIn } from "./support/auth";
import { deleteTaskDirectly, resetDatabase, seedTask } from "./support/db";

const MISSING_ID = "00000000-0000-4000-8000-000000000000";

test.beforeEach(async ({ context }) => {
  await resetDatabase();
  await signIn(context);
});

test("shows the global 404 page for an unknown route", async ({ page }) => {
  const response = await page.goto("/does-not-exist");

  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  await page.getByRole("link", { name: "Return to tasks" }).click();
  await expect(page).toHaveURL("/");
});

for (const [label, path] of [
  ["a non-existent task", `/tasks/${MISSING_ID}`],
  ["a malformed task id", "/tasks/not-a-uuid"],
  ["editing a non-existent task", `/tasks/${MISSING_ID}/edit`],
] as const) {
  test(`shows "Task not found." for ${label}`, async ({ page }) => {
    await page.goto(path);

    await expect(page.getByText("Task not found.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Back to tasks" })).toBeVisible();
  });
}

test("shows an error when deleting a task that was already removed", async ({
  page,
}) => {
  const id = await seedTask({ title: "Ghost task" });

  await page.goto(`/tasks/${id}`);
  await deleteTaskDirectly(id);

  await page.getByRole("button", { name: "Delete Ghost task" }).click();
  const dialog = page.getByRole("alertdialog");
  await dialog.getByRole("button", { name: "Delete task" }).click();

  await expect(dialog.getByText("Task not found.")).toBeVisible();
  await expect(page).toHaveURL(`/tasks/${id}`);
});

test("shows an error when saving a task that was already removed", async ({
  page,
}) => {
  const id = await seedTask({ title: "Vanishing task" });

  await page.goto(`/tasks/${id}/edit`);
  await deleteTaskDirectly(id);

  await page.getByLabel(/Task name/).fill("Too late");
  await page.getByRole("button", { name: "Save changes" }).click();

  await expect(page.getByText("Task not found.")).toBeVisible();
  await expect(page).toHaveURL(`/tasks/${id}/edit`);
});
