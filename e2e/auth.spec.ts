import { expect, test } from "@playwright/test";
import { countSessions, signIn } from "./support/auth";
import { resetDatabase } from "./support/db";

test.beforeEach(async () => {
  await resetDatabase();
});

test("redirects to the login page and keeps the requested path", async ({ page }) => {
  await page.goto("/tasks/new");

  await expect(page).toHaveURL("/login?returnTo=%2Ftasks%2Fnew");
  await expect(page.getByRole("heading", { name: "Welcome to Task Manager" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Log in" })).toHaveAttribute(
    "href",
    "/auth/login?returnTo=%2Ftasks%2Fnew"
  );
});

test("shows the signed-in user in the sidebar", async ({ context, page }) => {
  await signIn(context, { username: "alice" });

  await page.goto("/");

  await expect(page.getByText("Signed in as alice")).toBeVisible();
});

test("returns to the login page with a message when the session expired", async ({
  context,
  page,
}) => {
  await signIn(context, { expiresInMs: -60_000 });

  await page.goto("/");

  await expect(page).toHaveURL("/login?reason=expired");
  // Not getByRole("alert"): Next.js' route announcer also has that role.
  await expect(
    page.getByText("Your session has expired. Please log in again.")
  ).toBeVisible();
  expect(await countSessions()).toBe(0);
});

test("logs out and ends the session", async ({ context, page }) => {
  await signIn(context);
  await page.goto("/");

  await page.getByRole("button", { name: "Log out" }).click();

  // No identity provider is configured in E2E, so logout ends at /login.
  await expect(page).toHaveURL("/login");
  expect(await countSessions()).toBe(0);
  expect((await context.cookies()).map((cookie) => cookie.name)).not.toContain("session");

  await page.goto("/");
  await expect(page).toHaveURL("/login");
});

test("reports an unavailable identity provider", async ({ page }) => {
  await page.goto("/login");

  await page.getByRole("link", { name: "Log in" }).click();

  await expect(page).toHaveURL("/login?reason=unavailable");
  await expect(page.getByText(/temporarily unavailable/)).toBeVisible();
});

test("rejects a callback without a sign-in in progress", async ({ page }) => {
  await page.goto("/auth/callback?code=forged&state=forged");

  await expect(page).toHaveURL("/login?reason=failed");
  expect(await countSessions()).toBe(0);
});
