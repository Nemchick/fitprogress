import "fake-indexeddb/auto";
import { describe, it, expect, afterEach } from "vitest";
import Dexie from "dexie";
import { db, repository, FitDatabase } from "../../src/repositories/database";
import { catalog, starterDays } from "../../src/entities/catalog";
import { backupSchema, type Profile } from "../../src/entities/model";
const profile: Profile = {
  id: "p",
  name: "Кристина",
  age: 22,
  height: 174,
  target: null,
  goal: "Сила",
  weekly: 3,
  createdAt: "2026-01-01",
  updatedAt: "2026-01-01",
};
afterEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});
describe("Резервные копии", () => {
  it("импортирует и экспортирует без дублирования", async () => {
    const data = {
      version: 2,
      exportedAt: new Date().toISOString(),
      profiles: [profile],
      exercises: catalog,
      days: starterDays("p"),
      sessions: [],
      measurements: [],
      recovery: [],
    };
    await repository.import(data, false);
    await repository.import(data, false);
    const result = await repository.export();
    expect(result.profiles).toHaveLength(1);
    expect(result.days).toHaveLength(3);
    expect(backupSchema.safeParse(result).success).toBe(true);
  });
  it("отклоняет неверные данные и не очищает базу", async () => {
    await db.profiles.put(profile);
    await expect(repository.import({ version: 99 }, true)).rejects.toThrow();
    expect(await db.profiles.count()).toBe(1);
  });
  it("не допускает ссылки на отсутствующий профиль", () => {
    expect(
      backupSchema.safeParse({
        version: 2,
        exportedAt: "now",
        profiles: [],
        exercises: catalog,
        days: starterDays("missing"),
        sessions: [],
        measurements: [],
        recovery: [],
      }).success,
    ).toBe(false);
  });
  it("удаляет только выбранный профиль", async () => {
    await db.profiles.bulkPut([profile, { ...profile, id: "second" }]);
    await db.days.bulkPut([...starterDays("p"), ...starterDays("second")]);
    await repository.deleteProfile("p");
    expect(await db.profiles.count()).toBe(1);
    expect(await db.days.where("profileId").equals("second").count()).toBe(3);
  });
});
it("мигрирует базу с первой версии без потери профиля", async () => {
  const name = "migration-" + Date.now(),
    old = new Dexie(name);
  old.version(1).stores({
    profiles: "id",
    exercises: "id",
    days: "id,profileId",
    sessions: "id,profileId,status",
    measurements: "id,profileId,date",
  });
  await old.table("profiles").put({ ...profile, weekly: undefined });
  old.close();
  const migrated = new FitDatabase(name);
  await migrated.open();
  expect((await migrated.profiles.get("p"))?.weekly).toBe(3);
  expect(await migrated.recovery.count()).toBe(0);
  await migrated.delete();
});
