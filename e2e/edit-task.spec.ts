import { expect, test } from "@playwright/test";
import { signIn } from "./support/auth";
import { resetDatabase, seedTask } from "./support/db";

test.beforeEach(async ({ context }) => {
  await resetDatabase();
  await signIn(context);
});

test("updates the title and status of a task", async ({ page }) => {
  const id = await seedTask({
    title: "Original title",
    description: "Original description",
    status: "TODO",
  });

  await page.goto(`/tasks/${id}/edit`);

  // The form is pre-filled with the current values.
  const title = page.getByLabel(/Task name/);
  await expect(title).toHaveValue("Original title");
  await expect(page.getByLabel(/Description/)).toHaveValue("Original description");
  await expect(page.getByRole("combobox", { name: "Status" })).toHaveText("To do");

  await title.fill("Updated title");
  await page.getByRole("combobox", { name: "Status" }).click();
  await page.getByRole("option", { name: "Done" }).click();
  await page.getByRole("button", { name: "Save changes" }).click();

  await expect(page).toHaveURL(`/tasks/${id}`);
  await expect(page.getByRole("heading", { name: "Updated title" })).toBeVisible();
  await expect(page.getByText("Done")).toBeVisible();
  // With cacheComponents, the previous route (the edit form) stays in the DOM
  // as hidden <Activity> content, so scope the lookup to the visible paragraph.
  await expect(
    page.getByRole("paragraph").filter({ hasText: "Original description" })
  ).toBeVisible();

  await page.getByRole("link", { name: "Back to tasks" }).click();
  await expect(page.getByRole("link", { name: /Updated title/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Original title/ })).toHaveCount(0);
});

test("shows the server validation error for a blank title", async ({ page }) => {
  const id = await seedTask({ title: "Keep me" });

  await page.goto(`/tasks/${id}/edit`);
  await page.getByLabel(/Task name/).fill("   ");
  await page.getByRole("button", { name: "Save changes" }).click();

  await expect(page.getByText("Title is required")).toBeVisible();
  await expect(page).toHaveURL(`/tasks/${id}/edit`);
});

test("cancel returns to the detail page without saving", async ({ page }) => {
  const id = await seedTask({ title: "Unchanged" });

  await page.goto(`/tasks/${id}/edit`);
  await page.getByLabel(/Task name/).fill("Discarded edit");
  await page.getByRole("link", { name: "Cancel" }).click();

  await expect(page).toHaveURL(`/tasks/${id}`);
  await expect(page.getByRole("heading", { name: "Unchanged" })).toBeVisible();
});
