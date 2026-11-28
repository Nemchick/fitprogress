import { test, expect } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  // Playback is a third-party service. Verify our UI without depending on ads,
  // consent dialogs or regional availability; check real sources with the script.
  await page.route("https://www.youtube-nocookie.com/**", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: "<!doctype html><html><body>External video player</body></html>",
    }),
  );
  await page.goto("/");
  await page
    .getByRole("button", { name: "Заполню позже", exact: true })
    .click();
});

test("все 17 упражнений открывают встроенное видео, закрытие удаляет плеер", async ({
  page,
}) => {
  await page.goto("/#/workouts");
  await page.getByRole("button", { name: "Библиотека", exact: true }).click();
  const cards = page.locator(".library-card");
  await expect(cards).toHaveCount(17);
  for (let i = 0; i < 17; i++) {
    const name = await cards.nth(i).locator("h3").innerText();
    await cards.nth(i).click();
    const dialog = page.getByRole("dialog", { name, exact: true });
    await expect(dialog.locator("iframe")).toHaveCount(0);
    await expect(
      dialog.getByRole("link", { name: "Открыть на YouTube" }),
    ).toHaveAttribute(
      "href",
      /^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/,
    );
    await dialog
      .getByRole("button", { name: "Смотреть видео техники", exact: false })
      .click();
    const player = dialog.locator("iframe");
    await expect(player).toBeVisible();
    await expect(player).toHaveAttribute("title", `Видео: ${name}`);
    await expect(player).toHaveAttribute(
      "src",
      /^https:\/\/www\.youtube-nocookie\.com\/embed\/[\w-]{11}\?/,
    );
    await expect(player).toHaveAttribute(
      "referrerpolicy",
      "strict-origin-when-cross-origin",
    );
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await dialog.getByRole("button", { name: "Закрыть", exact: true }).click();
    await expect(page.locator("iframe")).toHaveCount(0);
  }
});

test("техника и видео доступны в тренировке, офлайн остаются текстовые подсказки", async ({
  page,
  context,
}) => {
  await page
    .getByRole("button", { name: "Начать тренировку", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Техника упражнения", exact: true })
    .first()
    .click();
  const dialog = page.getByRole("dialog");
  const exerciseName = await dialog
    .getByRole("heading", { level: 2 })
    .innerText();
  await expect(dialog.locator("iframe")).toHaveAttribute(
    "title",
    `Видео: ${exerciseName}`,
  );
  await expect(
    dialog.getByRole("heading", { name: "Техника", exact: true }),
  ).toBeVisible();
  await page.screenshot({
    path: `test-results/exercise-video-${test.info().project.name}.png`,
    fullPage: true,
  });
  await context.setOffline(true);
  await expect(
    dialog.getByRole("button", { name: /Для видео нужен интернет/ }),
  ).toBeDisabled();
  await expect(
    dialog.getByRole("heading", { name: "Частые ошибки", exact: true }),
  ).toBeVisible();
  await expect(dialog.locator("iframe")).toHaveCount(0);
  await context.setOffline(false);
  await expect(dialog.locator("iframe")).toBeVisible();
});
