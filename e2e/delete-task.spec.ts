import { expect, test } from "@playwright/test";
import { signIn } from "./support/auth";
import { countTasks, resetDatabase, seedTask } from "./support/db";

test.beforeEach(async ({ context }) => {
  await resetDatabase();
  await signIn(context);
});

test.describe("from the detail page", () => {
  test("deletes the task after confirmation", async ({ page }) => {
    const id = await seedTask({ title: "Doomed task" });
    await seedTask({ title: "Survivor" });

    await page.goto(`/tasks/${id}`);
    await page.getByRole("button", { name: "Delete Doomed task" }).click();

    const dialog = page.getByRole("alertdialog");
    await expect(dialog.getByRole("heading", { name: "Delete task?" })).toBeVisible();
    await expect(dialog).toContainText("Doomed task");
    await dialog.getByRole("button", { name: "Delete task" }).click();

    await expect(page).toHaveURL("/");
    await expect(page.getByRole("link", { name: /Survivor/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /Doomed task/ })).toHaveCount(0);
    expect(await countTasks()).toBe(1);
  });

  test("keeps the task when deletion is cancelled", async ({ page }) => {
    const id = await seedTask({ title: "Second chance" });

    await page.goto(`/tasks/${id}`);
    await page.getByRole("button", { name: "Delete Second chance" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Cancel" }).click();

    await expect(page.getByRole("alertdialog")).toBeHidden();
    await expect(page).toHaveURL(`/tasks/${id}`);
    await expect(page.getByRole("heading", { name: "Second chance" })).toBeVisible();
    expect(await countTasks()).toBe(1);
  });
});

test.describe("from the task list", () => {
  test("deletes the task after confirmation", async ({ page }) => {
    await seedTask({ title: "List victim" });

    await page.goto("/");
    await page.getByRole("button", { name: "Delete List victim" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete task" }).click();

    await expect(page.getByRole("heading", { name: "No tasks yet" })).toBeVisible();
    expect(await countTasks()).toBe(0);
  });

  test("keeps the task when deletion is cancelled", async ({ page }) => {
    await seedTask({ title: "List survivor" });

    await page.goto("/");
    await page.getByRole("button", { name: "Delete List survivor" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Cancel" }).click();

    await expect(page.getByRole("alertdialog")).toBeHidden();
    await expect(page.getByRole("link", { name: /List survivor/ })).toBeVisible();
    expect(await countTasks()).toBe(1);
  });
});
