import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright";
const base = process.env.SIGIL_PREVIEW_URL ?? "http://127.0.0.1:4178";
const meta = JSON.parse(readFileSync("apps/studio/src/seo-routes.json", "utf8"));
const browser = await chromium.launch({
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
});
try {
  const page = await browser.newPage({
    reducedMotion: "reduce",
    permissions: ["clipboard-read", "clipboard-write"],
  });
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && !m.text().includes("Failed to load resource"))
      errors.push(m.text());
  });
  const requests = [];
  await page.route(/^https:/, (route) => {
    const url = new URL(route.request().url());
    if (!url.hostname.includes("github")) return route.fulfill({ body: "" });
    requests.push(url.pathname);
    if (url.pathname === "/users/missing")
      return route.fulfill({ status: 404, json: { message: "Not Found" } });
    return route.fulfill({
      json:
        url.pathname === "/users/fixture"
          ? {
              id: 1,
              login: "fixture",
              name: "Fixture",
              created_at: "2020-01-01T00:00:00Z",
              avatar_url: "",
              followers: 2,
              following: 3,
              public_repos: 0,
              public_gists: 0,
            }
          : url.pathname.startsWith("/search")
            ? { total_count: 0, items: [] }
            : url.pathname.startsWith("/v4")
              ? { total: {}, contributions: [] }
              : [],
    });
  });
  const button = (name) => page.getByRole("button", { name, exact: true });
  const go = async (path) => {
    const response = await page.goto(base + path);
    assert.equal(response.status(), 200);
    await page.locator("h1").waitFor();
    assert.equal(await page.title(), meta[path].title);
  };
  if (!process.env.SKIP_MATRIX) {
    for (const mode of ["light", "dark"]) {
      await page.emulateMedia({ colorScheme: mode });
      for (const path of Object.keys(meta)) {
        await go(path);
        assert.equal(await page.locator("html").getAttribute("data-theme"), mode);
        assert.equal(await page.locator("main").count(), 1);
        assert.equal(
          await page.locator("link[rel=canonical]").getAttribute("href"),
          "https://sigil-cvt.pages.dev" + path,
        );
        for (const width of [320, 375, 390, 768, 1024, 1440, 1920]) {
          await page.setViewportSize({ width, height: 900 });
          const issues = await page.evaluate(() => {
            const problems = [];
            if (document.documentElement.scrollWidth > innerWidth)
              problems.push("width " + document.documentElement.scrollWidth);
            for (const el of document.querySelectorAll("input,select,button,a")) {
              if (!el.offsetWidth) continue;
              if (!(
                el.getAttribute("aria-label") ||
                el.innerText.trim() ||
                el.labels?.length ||
                el.getAttribute("aria-labelledby")
              ))
                problems.push("name " + el.outerHTML.slice(0, 100));
            }
            return problems;
          });
          if (issues.length) errors.push({ path, width, mode, issues });
        }
        console.log(mode, path, "7 widths");
      }
    }
    assert.deepEqual(errors, []);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await go("/studio");
  await page.keyboard.press("Tab");
  assert.equal(await page.evaluate(() => document.activeElement.getAttribute("href")), "#main");
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.activeElement.id === "main");
  await page.getByRole("link", { name: "View pack preview ↓" }).click();
  await page.waitForFunction(() => {
    const preview = document.querySelector("#pack-preview");
    const header = document.querySelector("header").getBoundingClientRect().bottom;
    const top = preview.getBoundingClientRect().top;
    return document.activeElement === preview && top >= header && top < header + 30;
  });
  const username = page.getByLabel("GitHub username");
  await username.fill("../bad");
  // Angular renders the disabled input binding on its next change-detection pass.
  // Also force a native submit to test the application guard independently of rendering.
  await username.evaluate((input) => input.closest("form").requestSubmit());
  await button("Load").and(page.locator("button:disabled")).waitFor();
  assert.equal(requests.length, 0);
  await username.fill("fixture");
  await button("Load").and(page.locator("button:not(:disabled)")).waitFor();
  assert.equal(requests.length, 0);
  await button("Load").click();
  await page.getByText("Live data for @fixture").waitFor();
  await username.fill("missing");
  await button("Load").click();
  await page.getByText(/No GitHub user named/).waitFor();
  const add = page.locator("#add-card");
  assert.equal(await button("Add card to pack").count(), 0);
  await add.locator(".vq-trigger").click();
  const options = add.locator(".vq-option");
  await options.nth(30).waitFor();
  const labels = (await options.allTextContents()).map((label) =>
    label.trim().replace(/ · Added$/, ""),
  );
  for (const name of ["Overview", "Streak", "Languages", "Heatmap"]) {
    const existing = options.filter({ hasText: name + " · Added" });
    await existing.waitFor();
    assert.equal(await existing.isDisabled(), true);
    await existing.evaluate((el) => el.click());
  }
  assert.equal(await button("Add card to pack").count(), 0);
  const ids = labels.map((label) => label.toLowerCase().replaceAll(" ", "-"));
  assert.equal(ids.length, 31);
  await add.locator("input[type=search]").fill("stars");
  await page.waitForFunction(() =>
    [...document.querySelectorAll("#add-card .vq-option")].every((item) =>
      item.textContent.toLowerCase().includes("stars"),
    ),
  );
  assert.ok((await options.count()) > 0 && (await options.count()) < 31);
  await page.keyboard.press("Escape");
  await add.locator(".vq-panel").waitFor({ state: "hidden" });
  assert.equal(await button("Add card to pack").count(), 0);
  const saved = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem("sigil-studio-state")).state);
  await page.locator("#param-text input").fill("123abc");
  await page.locator("pre").filter({ hasText: "text=123abc" }).waitFor();
  assert.match(
    decodeURIComponent(
      await page.locator("#pack-preview sigil-preview img").first().getAttribute("src"),
    ),
    /#123abc/,
  );
  assert.match(await page.locator("pre").innerText(), /text=123abc/);
  // While editing on mobile the selected card is visible without jumping back
  // to the full composition; it reflects the same render input.
  await page.locator("#card-options").evaluate((section) => {
    window.scrollTo(0, window.scrollY + section.getBoundingClientRect().top - 300);
  });
  await page.waitForFunction(() => {
    const dock = document.querySelector(".studio-mobile-preview");
    const header = document.querySelector("header").getBoundingClientRect().bottom;
    const bounds = dock.getBoundingClientRect();
    return (
      bounds.top >= header &&
      bounds.top <= header + 24 &&
      bounds.bottom < innerHeight &&
      decodeURIComponent(dock.querySelector("img").src).includes("#123abc")
    );
  });
  const trigger = page
    .locator("vq-select")
    .filter({ hasText: "Show rank badge" })
    .locator(".vq-trigger");
  for (const width of [320, 375, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 800 });
    await trigger.click();
    const panel = page.locator(":popover-open");
    await panel.waitFor();
    await page.waitForFunction(() => {
      const box = document.querySelector(":popover-open")?.getBoundingClientRect();
      return (
        box && box.left >= 0 && box.right <= innerWidth && box.top >= 0 && box.bottom <= innerHeight
      );
    });
    const contrast = await panel.locator(".vq-option[aria-pressed=true]").evaluate((el) => {
      const luminance = (rgb) => {
        const channels = rgb
          .match(/[\d.]+/g)
          .slice(0, 3)
          .map((v) => Number(v) / 255);
        const linear = channels.map((v) =>
          v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4,
        );
        return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
      };
      const style = getComputedStyle(el);
      const values = [luminance(style.color), luminance(style.backgroundColor)].sort(
        (a, b) => b - a,
      );
      return (values[0] + 0.05) / (values[1] + 0.05);
    });
    assert.ok(contrast >= 4.5, "selected option contrast " + contrast);
    await page.keyboard.press("Escape");
    await panel.waitFor({ state: "hidden" });
  }
  await trigger.click();
  await page.locator(":popover-open").getByText("Disabled", { exact: true }).click();
  assert.equal((await saved()).cards[0].params.show_rank, "0");
  await page.setViewportSize({ width: 390, height: 844 });
  const accent = page.locator("#override-accent input[type=color]");
  const background = page.locator("#override-bg input[type=color]");
  const defaultBackground = await background.inputValue();
  await accent.fill("#aabbcc");
  await page.waitForFunction(() => {
    const state = JSON.parse(localStorage.getItem("sigil-studio-state")).state;
    return state.overrides.accent === "#aabbcc";
  });
  await background.fill("#123456");
  await page.waitForFunction(() => {
    const state = JSON.parse(localStorage.getItem("sigil-studio-state")).state;
    return state.overrides.bg === "#123456";
  });
  await button("Reset background color").click();
  await page.waitForFunction((hex) => {
    const state = JSON.parse(localStorage.getItem("sigil-studio-state")).state;
    return (
      state.overrides.bg === undefined && document.querySelector("#override-bg input").value === hex
    );
  }, defaultBackground);
  // The signal changes during the click, before Angular paints the new snippet.
  // Wait for both the active control and its output before sampling the expected bytes.
  const formats = [
    ["HTML", "html", /^<a href="https:\/\/github\.com\/missing"><img src="/, "html"],
    ["URLs", "url", /^https?:\/\/[^\s]+\/c\/overview\/missing\?/, "txt"],
    ["Markdown", "markdown", /^\[!\[missing's overview\]\(/, "md"],
  ];
  for (const [label, format, pattern, extension] of formats) {
    await button(label).click();
    await page.getByRole("button", { name: label, exact: true, pressed: true }).waitFor();
    const snippet = page
      .locator("pre")
      .filter({ hasText: pattern })
      .filter({ hasText: "accent=aabbcc" });
    await snippet.waitFor();
    const code = await snippet.innerText();
    assert.equal((await saved()).exportFormat, format);
    assert.match(code, pattern);
    assert.match(code, /show_rank=0/);
    assert.match(code, /accent=aabbcc/);
    await button("Copy Embed snippet").click();
    await page.getByText("Copied", { exact: true }).waitFor();
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), code);
    const pending = page.waitForEvent("download");
    await button("Download snippet").click();
    const file = await pending;
    assert.equal(file.suggestedFilename(), "sigil-missing." + extension);
    assert.equal(readFileSync(await file.path(), "utf8"), code);
  }
  const cardOrder = async () => (await saved()).cards.map((card) => card.card);
  const movedOrder = ["streak", "overview", "languages", "heatmap"];
  const overviewBefore = (await saved()).cards[0];
  await button("Move overview down").press("Enter");
  assert.deepEqual(await cardOrder(), movedOrder);
  await button("Remove overview").press("Enter");
  assert.deepEqual(await cardOrder(), ["streak", "languages", "heatmap"]);
  await add.locator(".vq-trigger").click();
  const restoredChoice = options.filter({ hasText: /^\s*Overview\s*$/ });
  await restoredChoice.waitFor();
  assert.equal(await restoredChoice.isDisabled(), false);
  await page.keyboard.press("Escape");
  await add.locator(".vq-panel").waitFor({ state: "hidden" });
  await button("Undo").press("Enter");
  assert.deepEqual(await cardOrder(), movedOrder);
  assert.deepEqual((await saved()).cards[1], overviewBefore);
  assert.equal((await saved()).selectedUid, overviewBefore.uid);
  await button("Remove overview").waitFor();
  await button("Undo").waitFor({ state: "detached" });
  await add.locator(".vq-trigger").click();
  const addedAgain = options.filter({ hasText: "Overview · Added" });
  await addedAgain.waitFor();
  assert.equal(await addedAgain.isDisabled(), true);
  await page.keyboard.press("Escape");
  await add.locator(".vq-panel").waitFor({ state: "hidden" });
  // Deliver two actions within a single task, before Angular can repaint the
  // keyed rows. Undo must restore the live position, not the stale template index.
  await page.evaluate(() => {
    document.querySelector('button[aria-label="Move overview up"]').click();
    document.querySelector('button[aria-label="Remove overview"]').click();
  });
  assert.deepEqual(await cardOrder(), ["streak", "languages", "heatmap"]);
  await button("Undo").press("Enter");
  assert.deepEqual(await cardOrder(), ["overview", "streak", "languages", "heatmap"]);
  assert.deepEqual((await saved()).cards[0], overviewBefore);
  assert.equal((await saved()).selectedUid, overviewBefore.uid);
  await button("Remove overview").waitFor();
  await button("Undo").waitFor({ state: "detached" });
  // Two rapid moves must also resolve the same card identity, not swap a
  // different card using the original row index on the second action.
  await page.evaluate(() => {
    const move = document.querySelector('button[aria-label="Move overview down"]');
    move.click();
    move.click();
  });
  assert.deepEqual(await cardOrder(), ["streak", "languages", "overview", "heatmap"]);
  const before = await page.locator("html").getAttribute("data-theme");
  await page.locator(".theme-toggle").press("Enter");
  await page.reload();
  assert.notEqual(await page.locator("html").getAttribute("data-theme"), before);
  await page.locator("#github-username").waitFor();
  assert.equal(await username.inputValue(), "missing");
  await button("Reset").click();
  await button("Reset pack").click();
  await page.getByText("Sample data for @torvalds").waitFor();
  // An immediate count can still include the row that Angular is removing.
  const defaults = ["overview", "streak", "languages", "heatmap"];
  assert.deepEqual(
    (await saved()).cards.map((card) => card.card),
    defaults,
  );
  // Preview composition remains in pack order, fits the real panel width,
  // and uses two columns when there is enough room, not a vertical-only stack.
  for (const width of [320, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForFunction(
      () =>
        [...document.querySelectorAll(".preview-tile img")].length === 4 &&
        [...document.querySelectorAll(".preview-tile img")].every(
          (image) => image.naturalWidth > 0,
        ),
    );
    const layout = await page.evaluate(() => {
      const canvas = document.querySelector(".preview-canvas");
      const tiles = [...canvas.querySelectorAll(".preview-tile")];
      const bounds = canvas.getBoundingClientRect();
      const panel = document.querySelector(".pack-preview-panel");
      const first = tiles[0].getBoundingClientRect(),
        second = tiles[1].getBoundingClientRect();
      const third = tiles[2].getBoundingClientRect(),
        fourth = tiles[3].getBoundingClientRect();
      const style = getComputedStyle(canvas);
      const contentWidth =
        bounds.width -
        parseFloat(style.paddingLeft) -
        parseFloat(style.paddingRight) -
        parseFloat(style.borderLeftWidth) -
        parseFloat(style.borderRightWidth);
      return {
        cards: tiles.map((tile) => tile.getAttribute("data-card")),
        panelWidth:
          panel.clientWidth -
          parseFloat(getComputedStyle(panel).paddingLeft) -
          parseFloat(getComputedStyle(panel).paddingRight),
        columns: style.gridTemplateColumns.split(" ").length,
        sameRow: Math.abs(first.top - second.top) <= 2,
        secondRowMatches: Math.abs(third.top - fourth.top) <= 2,
        singleColumnFits: Math.abs(fourth.width - contentWidth) <= 2,
        contained: tiles.every((tile) => {
          const rect = tile.getBoundingClientRect(),
            image = tile.querySelector("img"),
            img = image.getBoundingClientRect();
          return (
            rect.left >= bounds.left &&
            rect.right <= bounds.right + 1 &&
            img.left >= rect.left - 1 &&
            img.right <= rect.right + 1 &&
            Math.abs(img.width / img.height - image.naturalWidth / image.naturalHeight) < 0.08
          );
        }),
        noOverflow: document.documentElement.scrollWidth <= innerWidth,
      };
    });
    assert.deepEqual(layout.cards, defaults);
    const expectsGrid = layout.panelWidth >= 620;
    assert.equal(layout.columns, expectsGrid ? 2 : 1, "Preview columns at " + width);
    assert.equal(layout.sameRow, expectsGrid, "Preview row composition at " + width);
    assert.equal(layout.secondRowMatches, expectsGrid, "Second row composition at " + width);
    if (!expectsGrid) assert.equal(layout.singleColumnFits, true, "Mobile card width at " + width);
    assert.equal(layout.contained && layout.noOverflow, true, "Image sizing at " + width);
  }
  // Velqora 0.3.4 supports an unrestricted numeric step for decimal parameters.
  await page.setViewportSize({ width: 1440, height: 900 });
  await button("Edit Languages from preview").click();
  await page.waitForFunction(() => {
    const panel = document.querySelector("#pack-preview").getBoundingClientRect();
    const header = document.querySelector("header").getBoundingClientRect().bottom;
    const options = document.querySelector("#card-options").getBoundingClientRect();
    return (
      panel.top >= header &&
      panel.top <= header + 24 &&
      panel.bottom <= innerHeight &&
      options.top >= header
    );
  });
  const weight = page.locator("vq-number#param-size_weight input");
  assert.equal(await weight.getAttribute("step"), "any");
  await weight.fill("0.123");
  await page.waitForFunction(() => {
    const state = JSON.parse(localStorage.getItem("sigil-studio-state")).state;
    return state.cards.find((c) => c.card === "languages").params.size_weight === "0.123";
  });
  assert.match(await page.locator("pre").innerText(), /size_weight=0\.123/);
  await button("Edit Heatmap from preview").click();
  await page.locator("#param-weeks input").fill("52");
  await page.waitForFunction(() => {
    const card = document.querySelector(".preview-tile[data-card=heatmap]");
    const canvas = document.querySelector(".preview-canvas");
    return (
      card?.classList.contains("preview-tile--wide") &&
      card.getBoundingClientRect().width > canvas.getBoundingClientRect().width * 0.8 &&
      card.querySelector("img")?.naturalWidth > 600
    );
  });
  await button("Edit Streak from preview").click();
  assert.equal(
    (await saved()).selectedUid,
    (await saved()).cards.find((c) => c.card === "streak").uid,
  );
  await page.locator(".preview-tile--selected[data-card=streak]").waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  for (const id of defaults) {
    const remove = button("Remove " + id);
    await remove.click();
    await remove.waitFor({ state: "detached" });
  }
  assert.equal(await page.locator(".pack-row").count(), 0);
  assert.deepEqual((await saved()).cards, []);
  await page.getByText("No cards in this pack").waitFor();
  for (const id of ids) {
    await add.locator(".vq-trigger").click();
    const option = options.filter({
      hasText: new RegExp("^\\s*" + labels[ids.indexOf(id)] + "\\s*$"),
    });
    await option.and(page.locator("button:not(:disabled)")).waitFor();
    if (id === ids[0]) {
      // Same-task double selection must still produce one card.
      await option.evaluate((el) => {
        el.click();
        el.click();
      });
    } else if (id === ids[1]) {
      await add.locator("input[type=search]").fill(labels[ids.indexOf(id)]);
      await option.waitFor();
      await add.locator("input[type=search]").press("Enter");
    } else {
      await option.click();
    }
    await add.locator(".vq-panel").waitFor({ state: "hidden" });
    await add.locator(".vq-trigger").filter({ hasText: "Choose from 31 cards" }).waitFor();
    await button("Remove " + id).waitFor();
    assert.equal((await cardOrder()).filter((entry) => entry === id).length, 1);
  }
  assert.deepEqual(
    (await saved()).cards.map((c) => c.card),
    ids,
  );
  await page.waitForFunction(() => {
    const imgs = [...document.querySelectorAll("#pack-preview sigil-preview img")];
    return imgs.length === 31 && imgs.every((img) => img.naturalWidth > 0);
  });
  await add.locator(".vq-trigger").click();
  await options.nth(30).waitFor();
  assert.equal(await options.count(), 31);
  assert.equal(await add.locator(".vq-option:disabled").count(), 31);
  await page.keyboard.press("Escape");
  await add.locator(".vq-panel").waitFor({ state: "hidden" });
  assert.equal(await button("Add card to pack").count(), 0);
  assert.deepEqual(
    await page
      .locator(".preview-tile")
      .evaluateAll((tiles) => tiles.map((tile) => tile.getAttribute("data-card"))),
    ids,
  );
  // Even deep in a 31-card composition, the edited card is visible in
  // the independently scrolling desktop preview, without scrolling the page back.
  await page.setViewportSize({ width: 1440, height: 900 });
  await button("Edit " + ids[ids.length - 1] + " card").click();
  await page.waitForFunction(() => {
    const canvas = document.querySelector(".preview-canvas");
    const bounds = canvas.getBoundingClientRect();
    const card = document.querySelector(".preview-tile--selected").getBoundingClientRect();
    const panel = document.querySelector("#pack-preview").getBoundingClientRect();
    const header = document.querySelector("header").getBoundingClientRect().bottom;
    return (
      canvas.scrollHeight > canvas.clientHeight &&
      canvas.scrollTop > 0 &&
      panel.top >= header &&
      panel.top <= header + 24 &&
      panel.bottom <= innerHeight &&
      card.top >= bounds.top - 1 &&
      card.top < bounds.bottom
    );
  });
  console.log("All 31 unique card images decoded and choices disabled");
  await go("/themes");
  await page.getByLabel("Search themes").fill("paper");
  await page.waitForURL("**/themes?q=paper");
  await button("Use the Paper theme").click();
  await page.waitForURL("**/studio");
  assert.equal((await saved()).theme, "paper");
  assert.deepEqual(errors, []);
  console.log("Studio interactions passed");
} finally {
  await browser.close();
}
