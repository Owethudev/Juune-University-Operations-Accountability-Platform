import { expect, test, type Page } from "@playwright/test";

async function signIn(page: Page, role: "employee" | "department_manager" | "platform_admin") {
  await page.getByLabel("Demo role").selectOption(role);
  await page.getByRole("button", { name: "Continue to demo" }).click();
  await expect(page.getByRole("heading", { name: "Sign in", exact: true })).toBeHidden();
}

test("production build: employee submits a request and reads their own profile", async ({ page }, info) => {
  await page.goto("/requests/new");
  await expect(page.getByRole("heading", { name: "Sign in", exact: true })).toBeVisible();
  await signIn(page, "employee");
  await page.getByRole("link", { name: "New Request", exact: true }).first().click();
  await page.getByLabel("Category").selectOption({ label: "IT support" });
  const summary = `Synthetic browser request: ${info.project.name}`;
  await page.getByLabel("Summary").fill(summary);
  await page.getByLabel("Description").fill("A synthetic request for the isolated browser regression suite.");
  await page.getByRole("button", { name: "Submit Request" }).click();
  await page.getByRole("link", { name: "View request" }).click();
  await expect(page.getByText(summary, { exact: true }).first()).toBeVisible();

  const profileResponse = page.waitForResponse((response) =>
    response.url().endsWith("/api/v1/profile") && response.request().method() === "GET",
  );
  await page.getByRole("link", { name: /Profile for Alex Demo/ }).first().click();
  expect((await profileResponse).status()).toBe(200);
  await expect(page.getByText("Alex Demo", { exact: true }).last()).toBeVisible();
  await expect(page.getByText("Profile information is read-only.")).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { name: "Sign in", exact: true })).toBeVisible();
});

test("production build: administrator opens governance and the audit log", async ({ page }) => {
  await page.goto("/");
  await signIn(page, "platform_admin");
  await page.getByRole("link", { name: "Admin Console", exact: true }).first().click();
  await expect(page.getByRole("heading", { name: "System Configuration & Operational Governance" })).toBeVisible();
  await page.getByRole("link", { name: "Audit Log", exact: true }).first().click();
  await expect(page.getByRole("heading", { name: "Audit Log", exact: true }).first()).toBeVisible();
});
