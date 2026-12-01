import { expect, test } from "@playwright/test";
import { signIn } from "./support/auth";
import { resetDatabase, seedTask } from "./support/db";

test.beforeEach(async ({ context }) => {
  await resetDatabase();
  await signIn(context);
});

test("shows the empty state when there are no tasks", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { name: "Tasks", level: 1 })).toBeVisible();
  await expect(page.getByRole("heading", { name: "No tasks yet" })).toBeVisible();

  await page.getByRole("link", { name: "Create task" }).click();
  await expect(page).toHaveURL("/tasks/new");
});

test("lists tasks newest first with description and status", async ({ page }) => {
  await seedTask({
    title: "Older task",
    description: "Written first",
    status: "DONE",
    createdAt: new Date("2026-01-01T00:00:00Z"),
  });
  await seedTask({
    title: "Newer task",
    status: "IN_PROGRESS",
    createdAt: new Date("2026-01-02T00:00:00Z"),
  });

  await page.goto("/");

  const rows = page.getByRole("row");
  // Header row + two task rows.
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(1)).toContainText("Newer task");
  await expect(rows.nth(1)).toContainText("In progress");
  await expect(rows.nth(2)).toContainText("Older task");
  await expect(rows.nth(2)).toContainText("Written first");
  await expect(rows.nth(2)).toContainText("Done");
});

test("navigates to the create page from the New task button", async ({ page }) => {
  await page.goto("/");

  await page.getByRole("link", { name: "New task" }).click();

  await expect(page).toHaveURL("/tasks/new");
  await expect(page.getByRole("heading", { name: "Create a task" })).toBeVisible();
});

test("opens the task detail page when a task is clicked", async ({ page }) => {
  const id = await seedTask({ title: "Clickable task" });

  await page.goto("/");
  await page.getByRole("link", { name: /Clickable task/ }).click();

  await expect(page).toHaveURL(`/tasks/${id}`);
  await expect(page.getByRole("heading", { name: "Clickable task" })).toBeVisible();
});
