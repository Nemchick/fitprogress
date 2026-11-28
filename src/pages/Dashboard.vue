<script setup lang="ts">
import { computed, ref } from "vue";
import { useRouter, RouterLink } from "vue-router";
import {
  Play,
  Plus,
  Dumbbell,
  Flame,
  Scale,
  Timer,
  Check,
  CalendarDays,
  Sparkles,
  Target,
  TrendingUp,
  Leaf,
  ChevronRight,
} from "lucide-vue-next";
import { useFit } from "../app/store";
import {
  weeklySessions,
  weekStart,
  streak,
  weightChange,
} from "../services/calculations";
import Modal from "../shared/Modal.vue";
import { today, uid } from "../entities/model";
const fit = useFit(),
  router = useRouter();
const now = new Date(),
  week = weekStart();
const days = Array.from({ length: 7 }, (_, i) => {
  const d = new Date(week);
  d.setDate(d.getDate() + i);
  return d;
});
const weekCount = computed(() => weeklySessions(fit.history).length),
  currentWeight = computed(
    () => fit.myMeasurements.filter((m) => m.weight !== null).at(-1)?.weight,
  ),
  next = computed(
    () =>
      [...fit.myDays].sort(
        (a, b) =>
          ((a.weekday - now.getDay() + 7) % 7) -
          ((b.weekday - now.getDay() + 7) % 7),
      )[0],
  );
const needsWeight = computed(
  () =>
    !fit.myMeasurements.some((m) => m.weight !== null) &&
    !localStorage.getItem(`fit-onboard-${fit.selected}`),
);
const onboarding = ref(true),
  weight = ref<number | null>(null),
  formError = ref("");
async function saveWeight() {
  if (!weight.value || weight.value < 30 || weight.value > 300) {
    formError.value = "Укажи вес от 30 до 300 кг";
    return;
  }
  const iso = new Date().toISOString();
  await fit.saveMeasurement({
    id: uid(),
    profileId: fit.selected,
    date: today(),
    weight: weight.value,
    waist: null,
    belly: null,
    glutes: null,
    hips: null,
    chest: null,
    arms: null,
    comment: "",
    photo: null,
    createdAt: iso,
    updatedAt: iso,
  });
  onboarding.value = false;
}
function skipWeight() {
  localStorage.setItem(`fit-onboard-${fit.selected}`, "later");
  onboarding.value = false;
}
async function start() {
  if (fit.active) await router.push("/active");
  else if (next.value) {
    await fit.start(next.value);
    await router.push("/active");
  } else await router.push("/workouts");
}
const completed = (d: Date) =>
  fit.history.some(
    (s) => new Date(s.finishedAt!).toDateString() === d.toDateString(),
  );
</script>
<template>
  <div class="page-heading">
    <div>
      <div class="eyebrow">
        {{
          now.toLocaleDateString("ru-RU", {
            weekday: "long",
            day: "numeric",
            month: "long",
          })
        }}
      </div>
      <h1>
        Привет, {{ fit.profile?.name }}<span class="greeting-dot">✳</span>
      </h1>
      <p>Каждая тренировка — шаг к лучшей версии себя.</p>
    </div>
    <RouterLink class="button secondary" to="/measurements"
      ><Plus :size="18" /> Добавить замер</RouterLink
    >
  </div>
  <div class="dashboard-top">
    <section class="hero card">
      <div class="hero-content">
        <div class="tag"><span></span> ТВОЯ СЛЕДУЮЩАЯ ТРЕНИРОВКА</div>
        <h2>{{ next?.name || "Новая глава твоего прогресса" }}</h2>
        <p>Становись сильнее. Чувствуй себя лучше.</p>
        <div class="hero-meta">
          <span
            ><Dumbbell :size="17" />
            {{ next?.exercises.length || 0 }} упражнений</span
          ><span><Timer :size="17" /> 50–65 мин</span
          ><span class="level">Начальный уровень</span>
        </div>
        <button class="button primary" @click="start">
          <Play :size="18" fill="currentColor" />{{
            fit.active ? "Продолжить тренировку" : "Начать тренировку"
          }}</button
        ><span class="hero-foot">{{
          next?.program || "Создай свою программу"
        }}</span>
      </div>
      <div class="hero-art" aria-hidden="true">
        <div class="orbit orbit-one"></div>
        <div class="orbit orbit-two"></div>
        <div class="orbit orbit-three"></div>
        <Dumbbell class="hero-dumbbell" :stroke-width="1.1" /><span
          class="art-cross"
          >+</span
        ><span class="art-caption">BUILD YOUR<br /><b>STRONG.</b></span>
      </div>
    </section>
    <section class="card weekly-card">
      <div class="section-title">
        <h3>Неделя в твоём ритме</h3>
        <CalendarDays :size="19" />
      </div>
      <div class="weekly-count">
        {{ weekCount }}<span> / {{ fit.profile?.weekly }}</span
        ><small>тренировок выполнено</small>
      </div>
      <div class="progress-track">
        <i
          :style="{
            width:
              Math.min(100, (weekCount / (fit.profile?.weekly || 3)) * 100) +
              '%',
          }"
        ></i>
      </div>
      <div class="week-grid">
        <div
          v-for="d in days"
          :key="d.toISOString()"
          :class="{
            today: d.toDateString() === now.toDateString(),
            planned: fit.myDays.some((x) => x.weekday === d.getDay()),
            complete: completed(d),
          }"
        >
          <small>{{
            d.toLocaleDateString("ru-RU", { weekday: "short" })
          }}</small><span
            ><Check v-if="completed(d)" :size="16" /><template v-else>{{
              d.getDate()
            }}</template></span
          ><i></i>
        </div>
      </div>
      <p class="tiny-note">
        {{
          weekCount >= (fit.profile?.weekly || 3)
            ? "Недельная цель достигнута. Отличная работа!"
            : "Регулярность важнее идеальности."
        }}
      </p>
    </section>
  </div>
  <div class="stat-grid">
    <section class="card stat">
      <div class="stat-label">Текущий вес <Scale :size="19" /></div>
      <div class="stat-number">{{ currentWeight ?? "—" }} <span>кг</span></div>
      <small>{{
        currentWeight ? "Последний записанный результат" : "Добавь первый замер"
      }}</small>
      <div class="stat-sub">
        За неделю:
        {{ weightChange(fit.myMeasurements, 7)?.toFixed(1) ?? "—" }} кг · за
        месяц: {{ weightChange(fit.myMeasurements, 30)?.toFixed(1) ?? "—" }} кг
      </div>
    </section>
    <section class="card stat">
      <div class="stat-label">Всего тренировок <Dumbbell :size="19" /></div>
      <div class="stat-number">
        {{ fit.history.length }} <span>занятий</span>
      </div>
      <small>{{
        fit.history.length
          ? "Ты создаёшь полезную привычку"
          : "Твоя история только начинается"
      }}</small>
      <div class="stat-sub">
        <TrendingUp :size="14" /> Каждое занятие имеет значение
      </div>
    </section>
    <section class="card stat">
      <div class="stat-label">Серия по плану <Flame :size="19" /></div>
      <div class="stat-number">
        {{ streak(fit.history, fit.profile?.weekly || 3) }} <span>нед.</span>
      </div>
      <small>недель с выполненной целью</small>
      <div class="stat-sub">
        <Leaf :size="14" /> Двигайся в комфортном темпе
      </div>
    </section>
    <section class="card stat">
      <div class="stat-label">Последняя тренировка <Timer :size="19" /></div>
      <div class="stat-number">
        {{ fit.history[0] ? Math.round(fit.history[0].elapsed / 60000) : "—" }}
        <span>мин</span>
      </div>
      <small>{{
        fit.history[0]?.name || "Пока нет завершённых занятий"
      }}</small>
      <div class="stat-sub">Твоё время для себя</div>
    </section>
  </div>
  <div class="dashboard-bottom">
    <section class="card program-overview">
      <div class="section-title">
        <div>
          <span class="eyebrow">ПЛАН НА НЕДЕЛЮ</span>
          <h3>Твоя программа</h3>
        </div>
        <RouterLink to="/workouts" class="text-link"
          >Все тренировки <ChevronRight :size="16"
        /></RouterLink>
      </div>
      <RouterLink
        v-for="(d, i) in fit.myDays.slice(0, 3)"
        :key="d.id"
        to="/workouts"
        class="program-row"
        ><span class="day-square"
          ><small>{{
            ["ВС", "ПН", "ВТ", "СР", "ЧТ", "ПТ", "СБ"][d.weekday]
          }}</small
          ><Dumbbell :size="20"
        /></span>
        <div class="grow">
          <h4>{{ d.name }}</h4>
          <p>
            {{ d.exercises.length }} упражнений <span>·</span>
            {{ d.cardioMinutes }} мин кардио
          </p>
        </div>
        <span class="program-badge">{{
          i === 1 ? "Верх тела" : "Нижняя часть"
        }}</span><ChevronRight :size="18"
      /></RouterLink>
      <div class="adaptation">
        <Sparkles :size="19" />
        <p>
          <strong>Начинаем бережно</strong><br />В первую неделю — 2 рабочих
          подхода. Освой технику, затем добавляй нагрузку.
        </p>
      </div>
    </section>
    <div class="right-stack">
      <section class="card tip-card">
        <div class="section-title">
          <span class="icon-tile"><Sparkles :size="20" /></span
          ><span class="eyebrow">ФОКУС НА СЕГОДНЯ</span>
        </div>
        <h3>Сначала техника.<br />Потом — килограммы.</h3>
        <p>
          Оставляй 2–3 повторения в запасе. Хорошее самочувствие и уверенные
          движения — твои главные ориентиры.
        </p>
        <div class="tip-footer"><span></span> Умный подход к прогрессу</div>
      </section>
      <section class="card achievement-card">
        <span class="achievement-icon"><Target :size="28" /></span>
        <div>
          <h4>
            {{
              fit.history.length
                ? "Первый шаг сделан"
                : "Всё начинается с первого шага"
            }}
          </h4>
          <p>
            {{
              fit.history.length
                ? "Первое занятие — уже в твоей истории."
                : "Заверши тренировку и получи первое достижение."
            }}
          </p>
        </div>
      </section>
    </div>
  </div>
  <Modal
    v-if="needsWeight && onboarding"
    title="Добро пожаловать, Кристина"
    @close="skipWeight"
    ><p class="muted">
      Твоя программа уже готова. Запиши текущий вес, чтобы отслеживать
      изменения. Целевой вес можно задать позже.
    </p>
    <form @submit.prevent="saveWeight">
      <label
        >Текущий вес, кг<input
          v-model.number="weight"
          type="number"
          min="30"
          max="300"
          step="0.1"
          placeholder="Введи свой вес"
          required
      /></label>
      <p v-if="formError" class="error">{{ formError }}</p>
      <div class="actions">
        <button class="button primary">Сохранить и начать</button
        ><button type="button" class="button secondary" @click="skipWeight">
          Заполню позже
        </button>
      </div>
    </form></Modal
  >
</template>
