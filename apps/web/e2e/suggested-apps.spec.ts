import { expect, test, type Page } from "@playwright/test";

const suggestedApps = { name: "Suggested apps", exact: true } as const;

async function startOnMainnet(page: Page) {
  // Select the real registry entry, but serve its RPC calls from the mock node.
  await page.route("https://rpc.gno.land/**", async (route) => {
    const { pathname, search } = new URL(route.request().url());
    const response = await route.fetch({ url: `http://127.0.0.1:26658${pathname}${search}` });
    await route.fulfill({ response });
  });
  await page.goto("/?net=mainnet");
  await expect(page.locator("button.island__status-item--network")).toContainText("Mainnet");
}

test("Discover opens a suggested realm in Browser by keyboard", async ({ page }) => {
  await startOnMainnet(page);
  await page.getByRole("button", { name: "Discover", exact: true }).focus();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("button", suggestedApps)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Back to Discover" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", suggestedApps)).toBeFocused();

  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("button", { name: "GovDAO", exact: true })).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(page.locator(".island__popover")).toHaveCount(0);
  await expect(page.locator("#window-realm input").first()).toHaveValue("gno.land/r/gov/dao");
});

test("Discover still launches desktop apps on a network without suggestions", async ({ page }) => {
  // The default e2e network has no suggestions.
  await page.goto("/");
  await expect(page.locator("button.island__status-item--network")).toContainText("Mock");
  await page.getByRole("button", { name: "Discover", exact: true }).focus();
  const panel = page.locator(".island__popover");
  await expect(panel.getByRole("button", { name: /Users/ })).toBeVisible();
  await expect(panel.getByRole("button", suggestedApps)).toHaveCount(0);
  await expect(panel.getByRole("button", { name: "GovDAO", exact: true })).toHaveCount(0);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(page.locator("#window-users")).toBeVisible();
});

test.describe("phone", () => {
  test.use({ viewport: { width: 390, height: 640 }, hasTouch: true, isMobile: true });

  test("Discover suggestions can be opened, left and launched by touch", async ({ page }) => {
    await startOnMainnet(page);
    await page.getByRole("button", { name: "Discover", exact: true }).tap();
    await page.getByRole("button", suggestedApps).tap();
    await page.getByRole("button", { name: "Back to Discover" }).tap();
    await page.getByRole("button", suggestedApps).tap();
    await page.getByRole("button", { name: "gnopm registry", exact: true }).tap();
    await expect(page.locator(".island__popover")).toHaveCount(0);
    await expect(page.locator("#window-realm input").first()).toHaveValue(
      "gno.land/r/moul/gnopm/registry/v0"
    );
  });
});
