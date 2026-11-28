import type {
  ExerciseSession,
  Session,
  Cardio,
  Measurement,
} from "../entities/model";
export function volume(e: ExerciseSession): number {
  if (["bodyweight", "time"].includes(e.exercise.mode)) return 0;
  return e.sets
    .filter((s) => s.done)
    .reduce(
      (n, s) =>
        n +
        (s.weight ?? 0) *
          (e.exercise.mode === "unilateral"
            ? ((s.reps ?? 0) + (s.rightReps ?? 0)) *
              (e.exercise.equipment === "Гантели" ? 2 : 1)
            : (s.reps ?? 0) * (e.exercise.mode === "dumbbells" ? 2 : 1)),
      0,
    );
}
export function recommend(e: ExerciseSession) {
  const sets = e.sets.filter((s) => s.done);
  if (e.sets.some((s) => s.pain))
    return {
      kind: "pain",
      text: "Прекрати болезненное упражнение. Не повышай нагрузку; при сохраняющейся боли обратись к специалисту.",
    };
  if (!sets.length)
    return {
      kind: "start",
      text: "Выбери комфортную нагрузку и запиши подходы. Начни с техники, оставляя запас повторений.",
    };
  if (
    sets.some(
      (s) =>
        s.effort === 5 ||
        (s.reps ?? 0) < e.plan.min ||
        (e.exercise.mode === "unilateral" && (s.rightReps ?? 0) < e.plan.min),
    )
  )
    return {
      kind: "reduce",
      text: "Нижняя граница повторений не достигнута или нагрузка слишком тяжёлая. Сохрани или снизь вес.",
    };
  if (
    sets.length >= e.plan.sets &&
    sets.every(
      (s) =>
        (s.reps ?? 0) >= e.plan.max &&
        (e.exercise.mode !== "unilateral" ||
          (s.rightReps ?? 0) >= e.plan.max) &&
        s.rir >= 2 &&
        s.effort <= 3 &&
        s.stable,
    )
  ) {
    const max = Math.max(...sets.map((s) => s.weight ?? 0));
    return {
      kind: "increase",
      text: ["time", "bodyweight"].includes(e.exercise.mode)
        ? "Все подходы на верхней границе с запасом. Рассмотри более сложный вариант после освоения техники."
        : `Верхняя граница достигнута с запасом и стабильной техникой. Рассмотри +${e.exercise.step} кг (до ${max + e.exercise.step} кг), только если шаг оборудования комфортен.`,
      weight: max + e.exercise.step,
    };
  }
  return {
    kind: "hold",
    text: "Сохрани нагрузку. Постепенно добавляй повторения в целевом диапазоне, сохраняя технику.",
  };
}
export function cardioRecommendation(records: Cardio[]): string {
  if (!records.length)
    return "Начни с умеренной интенсивности. Разговорный тест: ты можешь говорить фразами.";
  if (records[0].effort >= 4 || !records[0].recovered)
    return "Сохрани или снизь интенсивность и оцени восстановление.";
  if (
    records.length >= 3 &&
    records.slice(0, 3).every((r) => r.effort <= 2 && r.recovered)
  )
    return "Три лёгкие сессии с хорошим восстановлением: выбери одно изменение — +2 минуты, +0,2 км/ч, +1 п.п. наклона или минимальный шаг сопротивления.";
  return "Сохрани умеренную интенсивность. При разговорном тесте ты можешь говорить фразами.";
}
export function elapsed(s: Session, now = Date.now()) {
  return Math.floor(
    (s.elapsed + (s.status === "active" ? Math.max(0, now - s.resumedAt) : 0)) /
      1000,
  );
}
export function weekStart(date = new Date()) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}
export function weeklySessions(sessions: Session[], date = new Date()) {
  const start = weekStart(date),
    end = new Date(start);
  end.setDate(end.getDate() + 7);
  return sessions.filter(
    (s) =>
      s.status === "completed" &&
      new Date(s.finishedAt!) >= start &&
      new Date(s.finishedAt!) < end,
  );
}
export function streak(sessions: Session[], goal: number) {
  let count = 0;
  const d = weekStart();
  if (weeklySessions(sessions, d).length >= goal) count++;
  d.setDate(d.getDate() - 7);
  while (weeklySessions(sessions, d).length >= goal) {
    count++;
    d.setDate(d.getDate() - 7);
  }
  return count;
}
export function movingAverage(measures: Measurement[]) {
  return measures
    .filter((m) => m.weight !== null)
    .map((m) => {
      const end = new Date(m.date).getTime(),
        start = end - 6 * 86400000;
      const values = measures.filter(
        (x) =>
          x.weight !== null &&
          new Date(x.date).getTime() >= start &&
          new Date(x.date).getTime() <= end,
      );
      return {
        date: m.date,
        value: values.reduce((a, b) => a + b.weight!, 0) / values.length,
      };
    });
}
export function weightChange(measures: Measurement[], days: number) {
  const weights = measures
    .filter((m) => m.weight !== null)
    .sort((a, b) => a.date.localeCompare(b.date));
  if (weights.length < 2) return null;
  const last = weights.at(-1)!,
    cutoff = new Date(`${last.date}T12:00:00`);
  cutoff.setDate(cutoff.getDate() - days);
  const before = weights
    .filter((m) => new Date(`${m.date}T12:00:00`) <= cutoff)
    .at(-1);
  return before ? last.weight! - before.weight! : null;
}
export function csv(rows: (string | number | null)[][]) {
  return (
    "\uFEFF" +
    rows
      .map((row) =>
        row
          .map(
            (v) =>
              '"' +
              String(v ?? "")
                .replaceAll('"', '""')
                .replace(/^[=+@-]/, "'$&") +
              '"',
          )
          .join(";"),
      )
      .join("\r\n")
  );
}
