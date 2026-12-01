import { expect, test } from "@playwright/test";
import { signIn } from "./support/auth";
import { countTasks, resetDatabase, seedTask } from "./support/db";

test.beforeEach(async () => {
  await resetDatabase();
});

test("users only see and open their own tasks", async ({ context, page }) => {
  const bobId = await signIn(context, { username: "bob" });
  const bobsTask = await seedTask({ title: "Bob's task", ownerId: bobId });
  await seedTask({ title: "Legacy task", ownerId: "00000000-0000-0000-0000-000000000000" });

  await signIn(context, { username: "alice" });
  await seedTask({ title: "Alice's task" });

  await page.goto("/");
  const table = page.getByRole("table");
  await expect(table).toContainText("Alice's task");
  await expect(table).not.toContainText("Bob's task");
  await expect(table).not.toContainText("Legacy task");

  // Another user's task looks exactly like a missing one.
  await page.goto(`/tasks/${bobsTask}`);
  await expect(page.getByText("Task not found.")).toBeVisible();
  await page.goto(`/tasks/${bobsTask}/edit`);
  await expect(page.getByText("Task not found.")).toBeVisible();
});

test("a newly created task is invisible to other users", async ({ browser }) => {
  const aliceContext = await browser.newContext();
  const bobContext = await browser.newContext();
  await signIn(aliceContext, { username: "alice" });
  await signIn(bobContext, { username: "bob" });

  const alicePage = await aliceContext.newPage();
  await alicePage.goto("/tasks/new");
  await alicePage.getByLabel(/Task name/).fill("Alice only");
  await alicePage.getByRole("button", { name: "Create task" }).click();
  await expect(alicePage.getByRole("heading", { name: "Alice only" })).toBeVisible();
  const taskUrl = new URL(alicePage.url()).pathname;

  const bobPage = await bobContext.newPage();
  await bobPage.goto("/");
  await expect(bobPage.getByRole("heading", { name: "No tasks yet" })).toBeVisible();
  await bobPage.goto(taskUrl);
  await expect(bobPage.getByText("Task not found.")).toBeVisible();
  expect(await countTasks()).toBe(1);

  await aliceContext.close();
  await bobContext.close();
});

test("admins see and manage every task", async ({ context, page }) => {
  const bobId = await signIn(context, { username: "bob" });
  await seedTask({ title: "Bob's task", ownerId: bobId });
  await seedTask({ title: "Legacy task", ownerId: "00000000-0000-0000-0000-000000000000" });

  await signIn(context, { username: "admin", role: "admin" });
  await page.goto("/");

  const table = page.getByRole("table");
  await expect(table).toContainText("Bob's task");
  await expect(table).toContainText("Legacy task");

  await page.getByRole("button", { name: "Delete Bob's task" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete task" }).click();
  await expect(table).not.toContainText("Bob's task");
  expect(await countTasks()).toBe(1);
});
