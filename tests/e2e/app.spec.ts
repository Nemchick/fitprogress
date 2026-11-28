import { test, expect } from "@playwright/test";
test.beforeEach(async ({ page }) => {
  await page.goto("/");
  const later = page.getByRole("button", { name: "Заполню позже" });
  await expect(later).toBeVisible();
  await later.click();
});
test("главная адаптивна и не содержит выдуманных показателей", async ({
  page,
}) => {
  await expect(
    page.getByRole("heading", { name: "Привет, Кристина" }),
  ).toBeVisible();
  await expect(page.locator(".stat-number").first()).toContainText("—");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: `test-results/dashboard-${test.info().project.name}.png`,
    fullPage: true,
  });
});
test("подход, отдых, восстановление и завершение", async ({ page }) => {
  await page
    .getByRole("button", { name: "Начать тренировку", exact: true })
    .click();
  await expect(page).toHaveURL(/active/);
  await page
    .getByRole("spinbutton", { name: "Вес подхода 1", exact: true })
    .first()
    .fill("20");
  await page
    .getByRole("spinbutton", { name: "Повторы подхода 1", exact: true })
    .first()
    .fill("12");
  await page
    .getByRole("button", { name: "Завершить подход 1", exact: true })
    .first()
    .click();
  await expect(page.getByRole("status")).toContainText("ВРЕМЯ ОТДЫХА");
  await page.reload();
  await expect(
    page
      .getByRole("spinbutton", { name: "Вес подхода 1", exact: true })
      .first(),
  ).toHaveValue("20");
  await expect(
    page
      .getByRole("button", { name: "Отменить подход 1", exact: true })
      .first(),
  ).toBeVisible();
  await page.getByRole("button", { name: "Пауза", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Продолжить", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Продолжить", exact: true }).click();
  page.on("dialog", (d) => d.accept());
  await page
    .getByRole("button", { name: "Завершить тренировку", exact: true })
    .click();
  await expect(page).toHaveURL(/progress/);
  await expect(page.locator(".stat-number").first()).toContainText("1");
});
test("профили разделены, замеры сохраняются", async ({ page }) => {
  await page.goto("/#/profile");
  await page
    .getByRole("button", { name: "Новый профиль", exact: true })
    .click();
  await page.getByRole("textbox", { name: "Имя", exact: true }).fill("Алексей");
  await page.getByRole("button", { name: "Сохранить профиль" }).click();
  await expect(page.locator(".profile-row.chosen")).toContainText("Алексей");
  await page.goto("/#/measurements");
  await page
    .getByRole("button", { name: "Добавить замер", exact: true })
    .click();
  await page
    .getByRole("spinbutton", { name: "Вес, кг", exact: true })
    .fill("80");
  await page.getByRole("button", { name: "Сохранить замер" }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.locator('tbody')).toContainText('80');
  await page.reload();
  await expect(page.locator("tbody")).toContainText("80");
  await page.goto("/#/profile");
  await page.locator(".profile-row").filter({ hasText: "Кристина" }).click();
  await page.goto("/#/measurements");
  await expect(
    page.getByText("Пока нет записей", { exact: true }),
  ).toBeVisible();
});
test("конструктор, резервная копия и импорт", async ({ page }) => {
  await page.goto("/#/workouts");
  await page.getByRole("button", { name: "Создать тренировку" }).click();
  await page
    .getByRole("textbox", { name: "Название тренировочного дня" })
    .fill("Домашняя");
  await page
    .getByRole("combobox", { name: "Добавить упражнение", exact: true })
    .selectOption("exercise-10");
  await page.getByRole("button", { name: "Сохранить тренировку" }).click();
  await expect(
    page.getByRole("heading", { name: "Домашняя", exact: true }),
  ).toBeVisible();
  await page.goto("/#/profile");
  const downloadEvent = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Скачать резервную копию JSON" })
    .click();
  const downloaded = await downloadEvent;
  const path = await downloaded.path();
  expect(path).toBeTruthy();
  await page.locator("input[type=file]").setInputFiles(path!);
  await expect(page.getByRole("dialog")).toContainText("Предпросмотр");
  await page.getByRole("button", { name: "Объединить данные" }).click();
  await expect(page.getByRole("status")).toContainText("восстановлена");
});
test("офлайн после установки Service Worker", async ({ page, context }) => {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Привет, Кристина" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Начать тренировку", exact: true })
    .click();
  await expect(page).toHaveURL(/active/);
  await expect(
    page.getByText("Офлайн · все записи сохраняются на устройстве"),
  ).toBeVisible();
});
