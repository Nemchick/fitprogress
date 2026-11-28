import { z } from "zod";
export const uid = () => crypto.randomUUID();
export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
export const profileSchema = z.object({
  id: z.string(),
  name: z.string().trim().min(1).max(60),
  age: z.number().min(14).max(100),
  height: z.number().min(100).max(250),
  goal: z.string(),
  target: z.number().min(30).max(300).nullable(),
  weekly: z.number().int().min(1).max(7),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Profile = z.infer<typeof profileSchema>;
export const exerciseSchema = z.object({
  id: z.string(),
  name: z.string().min(1),
  muscle: z.string(),
  secondary: z.string(),
  equipment: z.string(),
  difficulty: z.string(),
  technique: z.string(),
  mistakes: z.string(),
  alternatives: z.array(z.string()),
  mode: z.enum(["normal", "dumbbells", "unilateral", "time", "bodyweight"]),
  step: z.number().positive(),
});
export type Exercise = z.infer<typeof exerciseSchema>;
export const planExerciseSchema = z.object({
  exerciseId: z.string(),
  sets: z.number().int().min(1).max(10),
  min: z.number().min(1).max(300),
  max: z.number().min(1).max(300),
  rest: z.number().min(0).max(600),
});
export type PlanExercise = z.infer<typeof planExerciseSchema>;
export const daySchema = z.object({
  id: z.string(),
  profileId: z.string(),
  program: z.string().min(1),
  name: z.string().min(1),
  weekday: z.number().int().min(0).max(6),
  exercises: z.array(planExerciseSchema),
  cardio: z.string(),
  cardioMinutes: z.number().min(0).max(180),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type WorkoutDay = z.infer<typeof daySchema>;
export const setSchema = z.object({
  id: z.string(),
  weight: z.number().min(0).max(1000).nullable(),
  reps: z.number().min(0).max(1000).nullable(),
  rightReps: z.number().min(0).max(1000).nullable(),
  rir: z.number().min(0).max(10),
  effort: z.number().min(1).max(5),
  pain: z.boolean(),
  stable: z.boolean(),
  done: z.boolean(),
  comment: z.string(),
});
export type SetRecord = z.infer<typeof setSchema>;
export const exerciseSessionSchema = z.object({
  exercise: z.object({ ...exerciseSchema.shape }),
  plan: planExerciseSchema,
  sets: z.array(setSchema),
  skipped: z.boolean(),
});
export type ExerciseSession = z.infer<typeof exerciseSessionSchema>;
export const cardioSchema = z.object({
  type: z.string(),
  minutes: z.number().min(0).max(1440),
  speed: z.number().min(0).max(100),
  incline: z.number().min(0).max(40),
  resistance: z.number().min(0).max(100),
  distance: z.number().min(0).max(1000),
  pulse: z.number().min(0).max(250),
  effort: z.number().min(1).max(5),
  recovered: z.boolean(),
  comment: z.string(),
});
export type Cardio = z.infer<typeof cardioSchema>;
export const sessionSchema = z.object({
  id: z.string(),
  profileId: z.string(),
  dayId: z.string(),
  name: z.string(),
  startedAt: z.string(),
  finishedAt: z.string().nullable(),
  updatedAt: z.string(),
  status: z.enum(["active", "paused", "completed"]),
  elapsed: z.number().min(0),
  resumedAt: z.number(),
  restUntil: z.number(),
  exercises: z.array(exerciseSessionSchema),
  cardio: cardioSchema,
  comment: z.string(),
  effort: z.number().min(1).max(5),
});
export type Session = z.infer<typeof sessionSchema>;
const measureNumber = z.number().positive().max(400).nullable();
export const measurementSchema = z.object({
  id: z.string(),
  profileId: z.string(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  weight: measureNumber,
  waist: measureNumber,
  belly: measureNumber,
  glutes: measureNumber,
  hips: measureNumber,
  chest: measureNumber,
  arms: measureNumber,
  comment: z.string(),
  photo: z
    .string()
    .regex(/^data:image\/(png|jpeg|webp|gif);base64,/)
    .nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Measurement = z.infer<typeof measurementSchema>;
export const recoverySchema = z.object({
  id: z.string(),
  profileId: z.string(),
  date: z.string(),
  calories: z.number().min(0).max(10000),
  protein: z.number().min(0).max(500),
  fat: z.number().min(0).max(500),
  carbs: z.number().min(0).max(1500),
  steps: z.number().min(0).max(100000),
  sleep: z.number().min(0).max(24),
  energy: z.number().min(1).max(5),
  fatigue: z.number().min(1).max(5),
  feeling: z.string(),
  creatine: z.number().min(0).max(20),
  enabled: z.array(z.string()),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Recovery = z.infer<typeof recoverySchema>;
export const settingsSchema = z.object({
  id: z.string().regex(/^fit-(theme|profile|backup|guidance-.+|onboard-.+)$/),
  value: z.string(),
  updatedAt: z.string(),
});
export type AppSettings = z.infer<typeof settingsSchema>;
export const backupSchema = z
  .object({
    version: z.literal(2),
    exportedAt: z.string(),
    profiles: z.array(profileSchema),
    exercises: z.array(exerciseSchema),
    days: z.array(daySchema),
    sessions: z.array(sessionSchema),
    measurements: z.array(measurementSchema),
    recovery: z.array(recoverySchema),
    settings: z.array(settingsSchema).default([]),
  })
  .superRefine((data, ctx) => {
    const profiles = new Set(data.profiles.map((p) => p.id)),
      exercises = new Set(data.exercises.map((e) => e.id));
    for (const collection of [
      data.days,
      data.sessions,
      data.measurements,
      data.recovery,
    ]) {
      const ids = new Set<string>();
      for (const item of collection) {
        if (!profiles.has(item.profileId) || ids.has(item.id))
          ctx.addIssue({
            code: "custom",
            message: "Неверный профиль или повторяющийся ID",
          });
        ids.add(item.id);
      }
    }
    for (const day of data.days)
      for (const e of day.exercises)
        if (!exercises.has(e.exerciseId))
          ctx.addIssue({ code: "custom", message: "Упражнение не найдено" });
    if (
      profiles.size !== data.profiles.length ||
      exercises.size !== data.exercises.length
    )
      ctx.addIssue({ code: "custom", message: "Повторяющийся ID" });
  });
export type Backup = z.infer<typeof backupSchema>;
export const newSet = (): SetRecord => ({
  id: uid(),
  weight: null,
  reps: null,
  rightReps: null,
  rir: 2,
  effort: 3,
  pain: false,
  stable: true,
  done: false,
  comment: "",
});
