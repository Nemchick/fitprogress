<script setup lang="ts">
import { ref, computed } from "vue";
import {
  Trophy,
  TrendingUp,
  Dumbbell,
  Timer,
  Flame,
  Medal,
} from "lucide-vue-next";
import { useFit } from "../app/store";
import { volume, movingAverage, streak } from "../services/calculations";
import TrendChart from "../shared/TrendChart.vue";
const fit = useFit(),
  period = ref(30),
  metric = ref("weight"),
  exerciseId = ref(fit.exercises[0]?.id || "exercise-0");
const cutoff = computed(() => Date.now() - period.value * 86400000),
  sessions = computed(() =>
    fit.history
      .filter((s) => new Date(s.startedAt).getTime() >= cutoff.value)
      .reverse(),
  ),
  measurements = computed(() =>
    fit.myMeasurements.filter(
      (m) => new Date(m.date).getTime() >= cutoff.value && m.weight !== null,
    ),
  );
const exerciseData = computed(() =>
  sessions.value.flatMap((s) =>
    s.exercises
      .filter((e) => e.exercise.id === exerciseId.value && !e.skipped)
      .map((e) => ({ date: s.startedAt.slice(0, 10), e })),
  ),
);
const labels = computed(() =>
  metric.value === "weight"
    ? measurements.value.map((m) => m.date)
    : metric.value === "muscles"
      ? [
          ...new Set(
            sessions.value.flatMap((s) =>
              s.exercises.map((e) => e.exercise.muscle),
            ),
          ),
        ]
      : ["load", "reps", "volume"].includes(metric.value)
        ? exerciseData.value.map((d) => d.date)
        : sessions.value.map((s) => s.startedAt.slice(0, 10)),
);
const values = computed(() => {
  switch (metric.value) {
    case "weight":
      return measurements.value.map((m) => m.weight);
    case "load":
      return exerciseData.value.map((d) =>
        Math.max(
          0,
          ...d.e.sets.filter((s) => s.done).map((s) => s.weight || 0),
        ),
      );
    case "reps":
      return exerciseData.value.map((d) =>
        d.e.sets
          .filter((s) => s.done)
          .reduce((n, s) => n + (s.reps || 0) + (s.rightReps || 0), 0),
      );
    case "volume":
      return exerciseData.value.map((d) => volume(d.e));
    case "count":
      return sessions.value.map(() => 1);
    case "cardio":
      return sessions.value.map((s) => s.cardio.minutes);
    case "speed":
      return sessions.value.map((s) => s.cardio.speed);
    case "distance":
      return sessions.value.map((s) => s.cardio.distance);
    case "muscles":
      return labels.value.map((m) =>
        sessions.value
          .flatMap((s) => s.exercises)
          .filter((e) => e.exercise.muscle === m && !e.skipped)
          .reduce((a, e) => a + e.sets.filter((s) => s.done).length, 0),
      );
    default:
      return [];
  }
});
const metricNames: Record<string, string> = {
  weight: "Масса тела, кг",
  load: "Рабочий вес, кг",
  reps: "Повторения",
  volume: "Объём упражнения, кг",
  count: "Завершённые тренировки",
  cardio: "Кардио, мин",
  speed: "Скорость кардио, км/ч",
  distance: "Дистанция, км",
  muscles: "Подходы по группам мышц",
};
const average = computed(() => {
  const all = movingAverage(fit.myMeasurements);
  return measurements.value.map(
    (m) => all.find((a) => a.date === m.date)?.value ?? m.weight!,
  );
});
const achievements = computed(() => [
  {
    name: "Первый шаг",
    text: "Первая тренировка",
    done: fit.history.length >= 1,
  },
  {
    name: "В своём ритме",
    text: "5 тренировок",
    done: fit.history.length >= 5,
  },
  {
    name: "Сильная привычка",
    text: "10 тренировок",
    done: fit.history.length >= 10,
  },
  {
    name: "Больше уверенности",
    text: "25 тренировок",
    done: fit.history.length >= 25,
  },
  {
    name: "Полсотни шагов",
    text: "50 тренировок",
    done: fit.history.length >= 50,
  },
  {
    name: "Неделя по плану",
    text: "Недельная цель достигнута",
    done: streak(fit.history, fit.profile?.weekly || 3) >= 1,
  },
  {
    name: "Месяц регулярности",
    text: "4 недели подряд по плану",
    done: streak(fit.history, fit.profile?.weekly || 3) >= 4,
  },
  {
    name: "Становлюсь сильнее",
    text: "Новый силовой рекорд",
    done: fit.exercises.some((e) => {
      const results = fit.history
        .slice()
        .reverse()
        .flatMap((s) =>
          s.exercises
            .filter((x) => x.exercise.id === e.id)
            .map((x) =>
              Math.max(
                0,
                ...x.sets.filter((t) => t.done).map((t) => t.weight || 0),
              ),
            ),
        );
      return results.length > 1 && Math.max(...results.slice(1)) > results[0];
    }),
  },
  {
    name: "Больше движения",
    text: "Улучшение кардио",
    done:
      fit.history.length > 1 &&
      fit.history[0].cardio.minutes >
        Math.max(...fit.history.slice(1).map((s) => s.cardio.minutes)),
  },
]);
const records = computed(() =>
  fit.exercises.flatMap((e) => {
    const data = fit.history.flatMap((s) =>
      s.exercises.filter((x) => x.exercise.id === e.id),
    );
    if (!data.some((x) => x.sets.some((s) => s.done))) return [];
    const sets = data.flatMap((x) => x.sets.filter((s) => s.done)),
      weight = Math.max(...sets.map((s) => s.weight || 0));
    return [
      {
        name: e.name,
        weight,
        reps: Math.max(
          ...sets
            .filter((s) => (s.weight || 0) === weight)
            .map((s) => s.reps || 0),
        ),
        volume: Math.max(...data.map(volume)),
      },
    ];
  }),
);
</script>
<template>
  <div class="page-heading">
    <div>
      <div class="eyebrow">КАЖДЫЙ ШАГ ИМЕЕТ ЗНАЧЕНИЕ</div>
      <h1>Твой прогресс</h1>
      <p>Результаты, которые ты создаёшь сама.</p>
    </div>
    <select v-model.number="period" aria-label="Период статистики">
      <option :value="7">Неделя</option>
      <option :value="30">Месяц</option>
      <option :value="90">Три месяца</option>
      <option :value="180">Полгода</option>
      <option :value="365">Год</option>
      <option :value="36500">Всё время</option>
    </select>
  </div>
  <div class="stat-grid">
    <section class="card stat">
      <div class="stat-label">Тренировок за период<Dumbbell :size="19" /></div>
      <div class="stat-number">{{ sessions.length }}</div>
      <small>В твоём ритме</small>
    </section>
    <section class="card stat">
      <div class="stat-label">Активное время<Timer :size="19" /></div>
      <div class="stat-number">
        {{ Math.round(sessions.reduce((n, s) => n + s.elapsed, 0) / 60000) }}
        <span>мин</span>
      </div>
      <small>Вложено в себя</small>
    </section>
    <section class="card stat">
      <div class="stat-label">Кардио<Flame :size="19" /></div>
      <div class="stat-number">
        {{ sessions.reduce((n, s) => n + s.cardio.minutes, 0) }}
        <span>мин</span>
      </div>
      <small>Движение и выносливость</small>
    </section>
    <section class="card stat">
      <div class="stat-label">Достижения<Trophy :size="19" /></div>
      <div class="stat-number">
        {{ achievements.filter((a) => a.done).length }}
        <span>/ {{ achievements.length }}</span>
      </div>
      <small>Каждое — твоя маленькая победа</small>
    </section>
  </div>
  <section class="card chart-card">
    <div class="section-title">
      <h3>{{ metricNames[metric] }}</h3>
      <div class="filters">
        <select v-model="metric" aria-label="Метрика графика">
          <option v-for="(name, key) in metricNames" :key="key" :value="key">
            {{ name }}
          </option></select
        ><select
          v-if="['load', 'reps', 'volume'].includes(metric)"
          v-model="exerciseId"
          aria-label="Упражнение графика"
        >
          <option v-for="e in fit.exercises" :key="e.id" :value="e.id">
            {{ e.name }}
          </option>
        </select>
      </div>
    </div>
    <TrendChart
      v-if="values.length"
      :labels="labels"
      :values="values"
      :label="metricNames[metric]"
      :secondary="metric === 'weight' ? average : undefined"
      :bar="['count', 'muscles'].includes(metric)"
    />
    <div v-else class="empty">
      <TrendingUp :size="40" />
      <h3>Прогресс начинается с первой записи</h3>
      <p>Здесь появятся твои реальные результаты. Без сравнений с другими.</p>
    </div>
    <div v-if="values.length > 1" class="chart-comparison">
      <span
        >Первый результат <b>{{ values[0]?.toFixed(1) }}</b></span
      ><span
        >Последний результат <b>{{ values.at(-1)?.toFixed(1) }}</b></span
      ><span
        >Изменение
        <b>{{ ((values.at(-1) || 0) - (values[0] || 0)).toFixed(1) }}</b></span
      >
    </div>
    <p class="tiny-note">
      Объём сравнивается для одного упражнения; две гантели и обе стороны
      учитываются отдельно. Упражнения со своим весом и планка не переводятся в
      килограммы.
    </p>
  </section>
  <section class="card table-card">
    <div class="section-title">
      <h3>Личные рекорды</h3>
      <Trophy :size="22" />
    </div>
    <p v-if="!records.length" class="empty">Твои первые рекорды ещё впереди.</p>
    <div class="table-scroll">
      <table v-if="records.length">
        <thead>
          <tr>
            <th>Упражнение</th>
            <th>Макс. вес</th>
            <th>Повторы с этим весом</th>
            <th>Лучший объём</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in records" :key="r.name">
            <td>{{ r.name }}</td>
            <td>{{ r.weight }} кг</td>
            <td>{{ r.reps }}</td>
            <td>{{ r.volume }} кг</td>
          </tr>
        </tbody>
      </table>
    </div>
    <p v-if="fit.history.some((s) => s.cardio.minutes > 0)" class="notice">
      Самое долгое кардио:
      {{ Math.max(...fit.history.map((s) => s.cardio.minutes)) }} мин · лучшая
      средняя скорость на записанной дистанции:
      {{
        Math.max(
          ...fit.history
            .filter((s) => s.cardio.distance > 0 && s.cardio.minutes > 0)
            .map((s) => (s.cardio.distance / s.cardio.minutes) * 60),
          0,
        ).toFixed(1)
      }}
      км/ч
    </p>
  </section>
  <h2 class="section-heading">Маленькие победы</h2>
  <div class="achievements-grid">
    <section
      v-for="a in achievements"
      :key="a.name"
      class="card badge-card"
      :class="{ unlocked: a.done }"
    >
      <Medal :size="30" />
      <h3>{{ a.name }}</h3>
      <p>{{ a.text }}</p>
      <small>{{ a.done ? "Получено" : "Впереди" }}</small>
    </section>
  </div>
</template>
