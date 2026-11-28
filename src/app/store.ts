import { defineStore } from "pinia";
import { ref, computed } from "vue";
import { db, repository } from "../repositories/database";
import { catalog, starterDays } from "../entities/catalog";
import {
  uid,
  newSet,
  sessionSchema,
  type Profile,
  type Exercise,
  type WorkoutDay,
  type Session,
  type Measurement,
  type Recovery,
} from "../entities/model";
export const useFit = defineStore("fit", () => {
  const profiles = ref<Profile[]>([]),
    exercises = ref<Exercise[]>([]),
    days = ref<WorkoutDay[]>([]),
    sessions = ref<Session[]>([]),
    measurements = ref<Measurement[]>([]),
    recovery = ref<Recovery[]>([]),
    selected = ref(localStorage.getItem("fit-profile") || ""),
    ready = ref(false),
    error = ref("");
  const profile = computed(() =>
    profiles.value.find((p) => p.id === selected.value),
  );
  const myDays = computed(() =>
    days.value
      .filter((d) => d.profileId === selected.value)
      .sort((a, b) => ((a.weekday + 6) % 7) - ((b.weekday + 6) % 7)),
  );
  const mySessions = computed(() =>
    sessions.value
      .filter((s) => s.profileId === selected.value)
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt)),
  );
  const history = computed(() =>
    mySessions.value.filter((s) => s.status === "completed"),
  );
  const active = computed(() =>
    mySessions.value.find((s) => s.status !== "completed"),
  );
  const myMeasurements = computed(() =>
    measurements.value
      .filter((m) => m.profileId === selected.value)
      .sort((a, b) => a.date.localeCompare(b.date)),
  );
  const myRecovery = computed(() =>
    recovery.value
      .filter((m) => m.profileId === selected.value)
      .sort((a, b) => b.date.localeCompare(a.date)),
  );
  async function load() {
    [
      profiles.value,
      exercises.value,
      days.value,
      sessions.value,
      measurements.value,
      recovery.value,
    ] = await Promise.all([
      db.profiles.toArray(),
      db.exercises.toArray(),
      db.days.toArray(),
      db.sessions.toArray(),
      db.measurements.toArray(),
      db.recovery.toArray(),
    ]);
    if (!profiles.value.some((p) => p.id === selected.value))
      select(profiles.value[0]?.id || "");
  }
  function select(id: string) {
    selected.value = id;
    localStorage.setItem("fit-profile", id);
  }
  async function init() {
    try {
      await db.open();
      const settings = Object.keys(localStorage)
        .filter((key) =>
          /^fit-(theme|profile|backup|guidance-.+|onboard-.+)$/.test(key),
        )
        .map((id) => ({
          id,
          value: localStorage.getItem(id)!,
          updatedAt: new Date().toISOString(),
        }));
      await db.settings.bulkPut(settings);
      if (!(await db.exercises.count())) await db.exercises.bulkPut(catalog);
      await load();
      if (!profiles.value.length) await addProfile("Кристина", 22, 174);
      ready.value = true;
    } catch (e) {
      error.value =
        "Не удалось открыть локальную базу. Проверь доступ к хранилищу браузера. " +
        String(e);
    }
  }
  async function addProfile(name: string, age: number, height: number) {
    const now = new Date().toISOString();
    const p: Profile = {
      id: uid(),
      name,
      age,
      height,
      goal: "Снижение жировой массы и укрепление мышц",
      target: null,
      weekly: 3,
      createdAt: now,
      updatedAt: now,
    };
    await db.profiles.put(p);
    await db.days.bulkPut(starterDays(p.id));
    await load();
    select(p.id);
  }
  async function saveProfile(p: Profile) {
    await db.profiles.put(
      JSON.parse(JSON.stringify({ ...p, updatedAt: new Date().toISOString() })),
    );
    await load();
  }
  async function removeProfile(id: string) {
    await repository.deleteProfile(id);
    await load();
    if (!profiles.value.length) await addProfile("Кристина", 22, 174);
  }
  async function saveDay(day: WorkoutDay) {
    await db.days.put(
      JSON.parse(
        JSON.stringify({ ...day, updatedAt: new Date().toISOString() }),
      ),
    );
    await load();
  }
  async function saveSession(s: Session) {
    s.updatedAt = new Date().toISOString();
    const copy: Session = JSON.parse(JSON.stringify(s));
    // Empty numeric inputs represent an unrecorded value, never a fabricated zero.
    for (const e of copy.exercises)
      for (const set of e.sets)
        for (const key of ["weight", "reps", "rightReps"] as const) {
          if ((set[key] as unknown) === "") set[key] = null;
        }
    for (const e of copy.exercises) {
      if ((e.plan.rest as unknown) === "") e.plan.rest = 90;
      for (const set of e.sets) {
        if ((set.rir as unknown) === "") set.rir = 2;
      }
    }
    for (const key of [
      "minutes",
      "speed",
      "incline",
      "resistance",
      "distance",
      "pulse",
    ] as const)
      if ((copy.cardio[key] as unknown) === "") copy.cardio[key] = 0;
    try {
      await db.sessions.put(sessionSchema.parse(copy));
      error.value = "";
      const i = sessions.value.findIndex((x) => x.id === s.id);
      if (i < 0) sessions.value.push(s);
    } catch (e) {
      error.value =
        "Не удалось сохранить тренировку. Экспортируй резервную копию. " +
        String(e);
      throw e;
    }
  }
  async function start(
    day: WorkoutDay,
    week = Math.min(
      4,
      1 +
        Math.floor(
          (Date.now() -
            new Date(profile.value?.createdAt || Date.now()).getTime()) /
            604800000,
        ),
    ),
  ) {
    if (active.value) return active.value;
    const now = Date.now(),
      iso = new Date(now).toISOString();
    const s: Session = {
      id: uid(),
      profileId: selected.value,
      dayId: day.id,
      name: day.name,
      startedAt: iso,
      finishedAt: null,
      updatedAt: iso,
      status: "active",
      elapsed: 0,
      resumedAt: now,
      restUntil: 0,
      exercises: day.exercises.map((plan) => ({
        exercise: JSON.parse(
          JSON.stringify(
            exercises.value.find((e) => e.id === plan.exerciseId)!,
          ),
        ),
        plan: {
          ...plan,
          sets: week === 1 ? Math.min(2, plan.sets) : plan.sets,
        },
        sets: Array.from(
          { length: week === 1 ? Math.min(2, plan.sets) : plan.sets },
          newSet,
        ),
        skipped: false,
      })),
      cardio: {
        type: day.cardio,
        minutes: 0,
        speed: 0,
        incline: 0,
        resistance: 0,
        distance: 0,
        pulse: 0,
        effort: 3,
        recovered: true,
        comment: "",
      },
      comment: "",
      effort: 3,
    };
    return db.transaction("rw", db.sessions, async () => {
      const existing = await db.sessions
        .where("profileId")
        .equals(s.profileId)
        .filter((x) => x.status !== "completed")
        .first();
      if (existing) {
        if (!sessions.value.some((x) => x.id === existing.id))
          sessions.value.push(existing);
        return existing;
      }
      await db.sessions.put(JSON.parse(JSON.stringify(s)));
      sessions.value.push(s);
      return s;
    });
  }
  async function pause() {
    const s = active.value;
    if (!s) return;
    if (s.status === "active") {
      s.elapsed += Date.now() - s.resumedAt;
      s.status = "paused";
    } else {
      s.resumedAt = Date.now();
      s.status = "active";
    }
    await saveSession(s);
  }
  async function finish() {
    const s = active.value;
    if (!s) return;
    if (s.status === "active") s.elapsed += Date.now() - s.resumedAt;
    s.status = "completed";
    s.finishedAt = new Date().toISOString();
    s.restUntil = 0;
    await saveSession(s);
  }
  async function saveMeasurement(m: Measurement) {
    await db.measurements.put(JSON.parse(JSON.stringify(m)));
    await load();
  }
  async function saveStep(id: string, step: number) {
    if (!Number.isFinite(step) || step <= 0 || step > 50) return;
    const exercise = exercises.value.find((e) => e.id === id);
    if (!exercise) return;
    exercise.step = step;
    await db.exercises.put(JSON.parse(JSON.stringify(exercise)));
  }
  async function saveRecovery(r: Recovery) {
    await db.recovery.put(JSON.parse(JSON.stringify(r)));
    await load();
  }
  return {
    profiles,
    exercises,
    days,
    sessions,
    measurements,
    recovery,
    selected,
    ready,
    error,
    profile,
    myDays,
    mySessions,
    history,
    active,
    myMeasurements,
    myRecovery,
    init,
    load,
    select,
    addProfile,
    saveProfile,
    removeProfile,
    saveDay,
    saveSession,
    start,
    pause,
    finish,
    saveMeasurement,
    saveStep,
    saveRecovery,
  };
});
