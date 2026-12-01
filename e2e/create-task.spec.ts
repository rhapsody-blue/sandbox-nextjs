import { expect, test } from "@playwright/test";
import { signIn } from "./support/auth";
import { countTasks, resetDatabase } from "./support/db";

const UUID_PATH = /\/tasks\/[0-9a-f-]{36}$/;

test.beforeEach(async ({ context }) => {
  await resetDatabase();
  await signIn(context);
});

test("creates a task and shows it on the detail page and in the list", async ({
  page,
}) => {
  await page.goto("/tasks/new");

  await page.getByLabel(/Task name/).fill("  Write E2E tests  ");
  await page.getByLabel(/Description/).fill("Cover every user flow");
  await page.getByRole("button", { name: "Create task" }).click();

  await expect(page).toHaveURL(UUID_PATH);
  // The title is trimmed by validation.
  await expect(page.getByRole("heading", { name: "Write E2E tests", exact: true })).toBeVisible();
  await expect(page.getByText("Cover every user flow")).toBeVisible();
  await expect(page.getByText("To do")).toBeVisible();

  await page.getByRole("link", { name: "Back to tasks" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("link", { name: /Write E2E tests/ })).toBeVisible();
});

test("blocks submission while the required title is empty", async ({ page }) => {
  await page.goto("/tasks/new");

  const title = page.getByLabel(/Task name/);
  await page.getByRole("button", { name: "Create task" }).click();

  await expect(page).toHaveURL("/tasks/new");
  expect(await title.evaluate((el: HTMLInputElement) => el.validity.valueMissing)).toBe(true);
  expect(await countTasks()).toBe(0);
});

test("shows the server validation error, then succeeds after fixing it", async ({
  page,
}) => {
  await page.goto("/tasks/new");

  // Whitespace satisfies the browser's `required` check but fails server validation.
  const title = page.getByLabel(/Task name/);
  await title.fill("   ");
  await page.getByRole("button", { name: "Create task" }).click();

  await expect(page.getByText("Title is required")).toBeVisible();
  await expect(title).toHaveAttribute("aria-invalid", "true");
  expect(await countTasks()).toBe(0);

  await title.fill("Fixed title");
  await page.getByRole("button", { name: "Create task" }).click();

  await expect(page).toHaveURL(UUID_PATH);
  await expect(page.getByRole("heading", { name: "Fixed title" })).toBeVisible();
  expect(await countTasks()).toBe(1);
});

test("cancel returns to the task list without creating a task", async ({ page }) => {
  await page.goto("/tasks/new");

  await page.getByLabel(/Task name/).fill("Never saved");
  await page.getByRole("link", { name: "Cancel" }).click();

  await expect(page).toHaveURL("/");
  expect(await countTasks()).toBe(0);
});
