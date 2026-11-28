import Dexie, { type Table } from "dexie";
import type {
  Profile,
  Exercise,
  WorkoutDay,
  Session,
  Measurement,
  Recovery,
  Backup,
  AppSettings,
} from "../entities/model";
import { backupSchema } from "../entities/model";
export class FitDatabase extends Dexie {
  profiles!: Table<Profile, string>;
  exercises!: Table<Exercise, string>;
  days!: Table<WorkoutDay, string>;
  sessions!: Table<Session, string>;
  measurements!: Table<Measurement, string>;
  recovery!: Table<Recovery, string>;
  settings!: Table<AppSettings, string>;
  constructor(name = "fitprogress") {
    super(name);
    this.version(1).stores({
      profiles: "id",
      exercises: "id",
      days: "id,profileId",
      sessions: "id,profileId,status",
      measurements: "id,profileId,date",
    });
    this.version(2)
      .stores({ recovery: "id,profileId,date" })
      .upgrade((tx) =>
        tx
          .table("profiles")
          .toCollection()
          .modify((p) => {
            p.weekly ??= 3;
          }),
      );
    this.version(3).stores({ settings: "id" });
  }
}
export const db = new FitDatabase();
export interface Repository {
  export(): Promise<Backup>;
  import(data: unknown, replace: boolean): Promise<void>;
  deleteProfile(id: string): Promise<void>;
}
export const repository: Repository = {
  async export() {
    if (typeof localStorage !== "undefined")
      await db.settings.bulkPut(
        Object.keys(localStorage)
          .filter((id) =>
            /^fit-(theme|profile|backup|guidance-.+|onboard-.+)$/.test(id),
          )
          .map((id) => ({
            id,
            value: localStorage.getItem(id)!,
            updatedAt: new Date().toISOString(),
          })),
      );
    const [
      profiles,
      exercises,
      days,
      sessions,
      measurements,
      recovery,
      settings,
    ] = await Promise.all([
      db.profiles.toArray(),
      db.exercises.toArray(),
      db.days.toArray(),
      db.sessions.toArray(),
      db.measurements.toArray(),
      db.recovery.toArray(),
      db.settings.toArray(),
    ]);
    return {
      version: 2,
      exportedAt: new Date().toISOString(),
      profiles,
      exercises,
      days,
      sessions,
      measurements,
      recovery,
      settings,
    };
  },
  async import(input, replace) {
    const data = backupSchema.parse(input);
    await db.transaction(
      "rw",
      [
        db.profiles,
        db.exercises,
        db.days,
        db.sessions,
        db.measurements,
        db.recovery,
        db.settings,
      ],
      async () => {
        if (replace) for (const table of db.tables) await table.clear();
        await db.profiles.bulkPut(data.profiles);
        await db.exercises.bulkPut(data.exercises);
        await db.days.bulkPut(data.days);
        await db.sessions.bulkPut(data.sessions);
        await db.measurements.bulkPut(data.measurements);
        await db.recovery.bulkPut(data.recovery);
        await db.settings.bulkPut(data.settings);
      },
    );
    if (typeof localStorage !== "undefined") {
      if (replace)
        for (const key of Object.keys(localStorage))
          if (/^fit-/.test(key)) localStorage.removeItem(key);
      for (const setting of data.settings)
        localStorage.setItem(setting.id, setting.value);
      document.documentElement.classList.toggle(
        "light",
        localStorage.getItem("fit-theme") === "light",
      );
    }
  },
  async deleteProfile(id) {
    await db.transaction(
      "rw",
      [db.profiles, db.days, db.sessions, db.measurements, db.recovery],
      async () => {
        await db.profiles.delete(id);
        for (const table of [
          db.days,
          db.sessions,
          db.measurements,
          db.recovery,
        ])
          await table.where("profileId").equals(id).delete();
      },
    );
  },
};
