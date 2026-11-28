import "fake-indexeddb/auto";
import { beforeEach, afterEach, describe, it, expect, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { db } from "../../src/repositories/database";
import { useFit } from "../../src/app/store";
beforeEach(() => {
  const state = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => state.get(k) ?? null,
    setItem: (k: string, v: string) => state.set(k, v),
    removeItem: (k: string) => state.delete(k),
  });
  setActivePinia(createPinia());
});
afterEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
  vi.unstubAllGlobals();
});
describe("Жизненный цикл тренировки", () => {
  it("одновременные старты не создают дубликаты, программа не меняет историю", async () => {
    const fit = useFit();
    await fit.init();
    const day = fit.myDays[0];
    const [a, b] = await Promise.all([fit.start(day), fit.start(day)]);
    expect(a.id).toBe(b.id);
    expect(await db.sessions.count()).toBe(1);
    const active = fit.active!;
    active.exercises[0].sets[0].weight = 20;
    active.exercises[0].sets[0].reps = 12;
    active.exercises[0].sets[0].done = true;
    await fit.saveSession(active);
    await fit.pause();
    expect(fit.active?.status).toBe("paused");
    await fit.load();
    expect(fit.active?.exercises[0].sets[0].weight).toBe(20);
    day.exercises[0].sets = 7;
    await fit.saveDay(day);
    expect(fit.active?.exercises[0].plan.sets).toBe(2);
    await fit.finish();
    await fit.finish();
    expect(await db.sessions.count()).toBe(1);
    expect(fit.history).toHaveLength(1);
  });
  it("незавершённые значения сохраняются как null", async () => {
    const fit = useFit();
    await fit.init();
    await fit.start(fit.myDays[0]);
    const active = fit.active!;
    (active.exercises[0].sets[0].weight as unknown) = "";
    await fit.saveSession(active);
    expect(
      (await db.sessions.get(active.id))?.exercises[0].sets[0].weight,
    ).toBe(null);
  });
});
