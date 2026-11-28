import { describe, it, expect } from "vitest";
import { catalog } from "../../src/entities/catalog";
import {
  newSet,
  type ExerciseSession,
  type Cardio,
  type Measurement,
} from "../../src/entities/model";
import {
  recommend,
  volume,
  cardioRecommendation,
  weightChange,
  movingAverage,
  csv,
} from "../../src/services/calculations";
function exercise(mode = "normal"): ExerciseSession {
  return {
    exercise: {
      ...catalog[1],
      mode: mode as ExerciseSession["exercise"]["mode"],
    },
    plan: { exerciseId: catalog[1].id, sets: 3, min: 12, max: 15, rest: 90 },
    sets: Array.from({ length: 3 }, () => ({
      ...newSet(),
      weight: 40,
      reps: 15,
      rightReps: 15,
      done: true,
      rir: 3,
      effort: 2,
    })),
    skipped: false,
  };
}
describe("Силовая прогрессия", () => {
  it("предлагает шаг только на верхней границе всех подходов", () => {
    expect(recommend(exercise()).kind).toBe("increase");
    const e = exercise();
    e.sets[2].reps = 12;
    expect(recommend(e).kind).toBe("hold");
  });
  it("учитывает боль в том числе в незавершённом подходе", () => {
    const e = exercise();
    e.sets.push({ ...newSet(), pain: true });
    expect(recommend(e).kind).toBe("pain");
  });
  it("не повышает при нестабильной технике или без запаса", () => {
    const e = exercise();
    e.sets[0].stable = false;
    expect(recommend(e).kind).toBe("hold");
    e.sets[0].stable = true;
    e.sets[0].rir = 0;
    expect(recommend(e).kind).toBe("hold");
  });
  it("советует уменьшение при недостижении минимума", () => {
    const e = exercise();
    e.sets[2].reps = 11;
    expect(recommend(e).kind).toBe("reduce");
  });
  it("учитывает правую сторону", () => {
    const e = exercise("unilateral");
    e.sets[0].rightReps = 8;
    expect(recommend(e).kind).toBe("reduce");
  });
  it("не повышает при неполном плане", () => {
    const e = exercise();
    e.sets[2].done = false;
    expect(recommend(e).kind).toBe("hold");
  });
});
describe("Объём", () => {
  it("суммирует только выполненные подходы", () => {
    const e = exercise();
    e.sets[2].done = false;
    expect(volume(e)).toBe(1200);
  });
  it("учитывает две гантели", () =>
    expect(volume(exercise("dumbbells"))).toBe(3600));
  it("учитывает обе стороны", () =>
    expect(volume(exercise("unilateral"))).toBe(3600));
  it("не считает планку и свой вес в кг", () => {
    expect(volume(exercise("time"))).toBe(0);
    expect(volume(exercise("bodyweight"))).toBe(0);
  });
});
const cardio: Cardio = {
  type: "Дорожка",
  minutes: 20,
  speed: 4,
  incline: 3,
  resistance: 0,
  distance: 1,
  pulse: 0,
  effort: 2,
  recovered: true,
  comment: "",
};
describe("Кардио", () => {
  it("предлагает выбор одного изменения после трёх лёгких сессий", () =>
    expect(cardioRecommendation([cardio, cardio, cardio])).toContain(
      "выбери одно",
    ));
  it("не повышает после одной лёгкой сессии", () =>
    expect(cardioRecommendation([cardio])).not.toContain("выбери одно"));
  it("учитывает восстановление и тяжесть", () => {
    expect(cardioRecommendation([{ ...cardio, recovered: false }])).toContain(
      "снизь",
    );
    expect(cardioRecommendation([{ ...cardio, effort: 5 }])).toContain("снизь");
  });
});
const m = (date: string, weight: number): Measurement => ({
  id: date,
  profileId: "p",
  date,
  weight,
  waist: null,
  belly: null,
  glutes: null,
  hips: null,
  chest: null,
  arms: null,
  photo: null,
  comment: "",
  createdAt: date,
  updatedAt: date,
});
describe("Вес и экспорт", () => {
  it("показывает отсутствие базы вместо выдуманной дельты", () =>
    expect(weightChange([m("2026-01-01", 70)], 7)).toBe(null));
  it("рассчитывает изменение за неделю", () =>
    expect(weightChange([m("2026-01-01", 70), m("2026-01-08", 69)], 7)).toBe(
      -1,
    ));
  it("усредняет только последние семь дней", () =>
    expect(
      movingAverage([
        m("2026-01-01", 90),
        m("2026-01-08", 70),
        m("2026-01-09", 72),
      ]).at(-1)?.value,
    ).toBe(71));
  it("экранирует CSV и формулы", () => {
    expect(csv([["=SUM(A1)", 'a"b']])).toContain('"\'=SUM(A1)";"a""b"');
  });
});
