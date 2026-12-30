// Run against a local built preview; all GitHub requests are intercepted.
import assert from "node:assert/strict";
import { chromium } from "playwright";

const browser = await chromium.launch({
  headless: true,
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
});
const base = process.env.SIGIL_PREVIEW_URL ?? "http://127.0.0.1:4178";
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: "reduce",
  });
  const requests = [];
  let failedSecondPage = false;
  await context.route("https://api.github.com/**", async (route) => {
    const url = new URL(route.request().url());
    requests.push(url.pathname + url.search);
    const headers = {
      "content-type": "application/json",
      "access-control-allow-origin": "*",
      "access-control-expose-headers":
        "link,x-ratelimit-limit,x-ratelimit-remaining,x-ratelimit-reset,retry-after",
      "x-ratelimit-limit": "60",
      "x-ratelimit-remaining": "59",
    };
    if (url.pathname.endsWith("/repos")) {
      const page = url.searchParams.get("page");
      if (page === "2") {
        await new Promise((resolve) => setTimeout(resolve, 350));
        if (!failedSecondPage) {
          failedSecondPage = true;
          await route.fulfill({ status: 500, headers, body: '{"message":"fixture failure"}' });
          return;
        }
      }
      await route.fulfill({
        status: 200,
        headers: {
          ...headers,
          ...(page === "1"
            ? { link: '<https://api.github.com/users/octocat/repos?page=2>; rel="next"' }
            : {}),
        },
        body: page === "1" ? '[{"name":"fixture"}]' : "[]",
      });
    } else if (url.pathname.endsWith("/followers")) {
      await route.fulfill({
        status: 429,
        headers: { ...headers, "retry-after": "60" },
        body: '{"message":"rate limit"}',
      });
    } else {
      await route.fulfill({
        status: 200,
        headers,
        body: '{"login":"octocat","id":9007199254740993}',
      });
    }
  });
  const page = await context.newPage();
  await page.goto(base + "/explorer");
  await page.getByRole("heading", { name: "GitHub API Explorer" }).waitFor();
  assert.equal(requests.length, 0);
  const input = page.getByLabel("GitHub username");
  const load = page.getByRole("button", { name: "Load Profile" });
  for (const width of [768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    const a = await input.boundingBox(),
      b = await load.boundingBox();
    assert.ok(
      Math.abs(a.y + a.height / 2 - b.y - b.height / 2) <= 3,
      "Load button should align with input at " + width + "px: " + JSON.stringify([a, b]),
    );
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await input.fill("../bad");
  await load.and(page.locator("button:disabled")).waitFor();
  assert.equal(requests.length, 0);
  await input.fill("octocat");
  await load.and(page.locator("button:not(:disabled)")).waitFor();
  await page.getByRole("button", { name: "Load Profile" }).click();
  await page.getByText("HTTP 200", { exact: true }).waitFor();
  assert.equal(requests.length, 1);
  assert.match(await page.locator("pre").innerText(), /9007199254740993/);
  assert.match(await page.getByText(/GitHub quota:/).innerText(), /59 \/ 60/);
  await page.getByRole("button", { name: /Owned repositories/ }).click();
  assert.equal(requests.length, 1);
  await page.getByRole("button", { name: "Load Owned repositories" }).click();
  await page.getByText("HTTP 200", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByText("/users/octocat/repos?per_page=30&page=2", { exact: true }).waitFor();
  await page.getByText("HTTP 500", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Load Owned repositories" }).click();
  await page.getByText("No public items on this page.").waitFor();
  assert.equal(await page.getByRole("button", { name: "Next", exact: true }).isDisabled(), true);
  assert.deepEqual(requests, [
    "/users/octocat",
    "/users/octocat/repos?per_page=30&page=1",
    "/users/octocat/repos?per_page=30&page=2",
    "/users/octocat/repos?per_page=30&page=2",
  ]);
  await page.getByRole("button", { name: /Followers GET/ }).click();
  await page.getByRole("button", { name: "Load Followers" }).click();
  await page.getByText("HTTP 429", { exact: true }).waitFor();
  assert.equal(await page.getByRole("button", { name: "Load Followers" }).isDisabled(), true);
  await page.getByRole("button", { name: /Profile GET/ }).click();
  assert.equal(await page.getByRole("button", { name: "Load Profile" }).isDisabled(), true);
  await page.getByRole("link", { name: "Themes", exact: true }).first().click();
  await page.getByRole("link", { name: "API Explorer", exact: true }).first().click();
  await page.getByLabel("GitHub username").fill("octocat");
  assert.equal(await page.getByRole("button", { name: "Load Profile" }).isDisabled(), true);
  await page.setViewportSize({ width: 390, height: 844 });
  const endpoint = page.locator("#endpoint-picker");
  await endpoint.locator(".vq-trigger").click();
  await endpoint.locator(".vq-option").nth(13).waitFor();
  assert.equal(await endpoint.locator(".vq-option").count(), 14);
  await endpoint.locator("input[type=search]").fill("Owned repositories");
  await endpoint.locator(".vq-option").filter({ hasText: "Owned repositories" }).click();
  assert.equal(requests.length, 5);
  await endpoint.locator(".vq-panel").waitFor({ state: "hidden" });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await page.getByRole("button", { name: /toggle.*theme|switch.*theme/i }).click();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  console.log(
    "Explorer real rendered Chromium: no automatic GET, invalid login blocked, exact raw ID, quota, on-demand grouping, page next/empty, 429 cooldown across endpoints, mobile 14 options/no overflow.",
  );
} finally {
  await browser.close();
}
