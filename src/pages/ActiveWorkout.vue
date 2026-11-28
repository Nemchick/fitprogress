<script setup lang="ts">
import { ref, computed, onUnmounted } from "vue";
import { useRouter, RouterLink } from "vue-router";
import {
  Pause,
  Play,
  Check,
  Plus,
  Trash2,
  SkipForward,
  Info,
  Copy,
  ChevronUp,
  ChevronDown,
  Timer,
  CheckCheck,
} from "lucide-vue-next";
import { useFit } from "../app/store";
import {
  newSet,
  type ExerciseSession,
  type Exercise,
  type SetRecord,
} from "../entities/model";
import {
  elapsed,
  recommend,
  cardioRecommendation,
} from "../services/calculations";
import ExerciseInfo from "../features/ExerciseInfo.vue";
import Modal from "../shared/Modal.vue";
const fit = useFit(),
  router = useRouter(),
  now = ref(Date.now()),
  detail = ref<Exercise | null>(null),
  picker = ref<number | null>(null),
  message = ref(""),
  busy = ref(false);
const interval = setInterval(() => (now.value = Date.now()), 500);
onUnmounted(() => clearInterval(interval));
const s = computed(() => fit.active),
  rest = computed(() =>
    Math.max(0, Math.ceil(((s.value?.restUntil || 0) - now.value) / 1000)),
  ),
  time = computed(() => (s.value ? elapsed(s.value, now.value) : 0)),
  completed = computed(
    () =>
      s.value?.exercises.reduce(
        (n, e) => n + e.sets.filter((x) => x.done).length,
        0,
      ) || 0,
  ),
  total = computed(
    () =>
      s.value?.exercises
        .filter((e) => !e.skipped)
        .reduce((n, e) => n + e.sets.length, 0) || 0,
  );
const clock = (n: number) =>
  `${Math.floor(n / 60)
    .toString()
    .padStart(2, "0")}:${(n % 60).toString().padStart(2, "0")}`;
async function save() {
  if (s.value)
    try {
      await fit.saveSession(s.value);
    } catch {
      message.value =
        "Проверь введённые числа. Последняя корректная запись сохранена.";
    }
}
async function complete(e: ExerciseSession, set: SetRecord) {
  message.value = "";
  if (set.done) {
    set.done = false;
    await save();
    return;
  }
  if (s.value?.status === "paused") {
    message.value = "Продолжи тренировку перед записью подхода.";
    return;
  }
  if (
    typeof set.reps !== "number" ||
    !Number.isFinite(set.reps) ||
    set.reps > 1000 ||
    set.reps <= 0 ||
    (e.exercise.mode === "unilateral" &&
      (typeof set.rightReps !== "number" ||
        set.rightReps <= 0 ||
        set.rightReps > 1000)) ||
    (!["bodyweight", "time"].includes(e.exercise.mode) &&
      (typeof set.weight !== "number" || set.weight < 0 || set.weight > 1000))
  ) {
    message.value =
      "Заполни вес и фактические повторы (для одностороннего — обе стороны).";
    return;
  }
  set.done = true;
  if (s.value) s.value.restUntil = Date.now() + e.plan.rest * 1000;
  await save();
}
function previous(e: ExerciseSession) {
  return fit.history
    .flatMap((x) => x.exercises)
    .find((x) => x.exercise.id === e.exercise.id);
}
async function copyPrevious(e: ExerciseSession) {
  const p = previous(e);
  if (!p) return;
  e.sets.forEach((set, i) => {
    set.weight = p.sets[i]?.weight ?? p.sets[0]?.weight ?? null;
  });
  await save();
}
async function choose(id: string) {
  if (picker.value === null || !s.value) return;
  const exercise = fit.exercises.find((e) => e.id === id)!;
  const entry: ExerciseSession = {
    exercise: JSON.parse(JSON.stringify(exercise)),
    plan: { exerciseId: id, sets: 2, min: 12, max: 15, rest: 90 },
    sets: [newSet(), newSet()],
    skipped: false,
  };
  if (picker.value === -1) s.value.exercises.push(entry);
  else s.value.exercises.splice(picker.value, 1, entry);
  picker.value = null;
  await save();
}
async function move(i: number, delta: number) {
  if (!s.value) return;
  const arr = s.value.exercises,
    j = i + delta;
  if (j < 0 || j >= arr.length) return;
  [arr[i], arr[j]] = [arr[j], arr[i]];
  await save();
}
async function finish() {
  if (busy.value) return;
  if (!completed.value && !s.value?.cardio.minutes) {
    message.value = "Запиши хотя бы один подход или кардио перед завершением.";
    return;
  }
  if (!confirm("Завершить тренировку и сохранить её в историю?")) return;
  busy.value = true;
  try {
    await fit.finish();
    await router.push("/progress");
  } finally {
    busy.value = false;
  }
}
</script>
<template>
  <template v-if="s">
    <div class="page-heading">
      <div>
        <div class="eyebrow">ТВОЁ ВРЕМЯ ДЛЯ СЕБЯ</div>
        <h1>{{ s.name }}</h1>
        <p>Разминка 5–10 минут · вес выбирай самостоятельно</p>
      </div>
      <div class="live-clock">
        <Timer :size="22" />{{ clock(time)
        }}<span>{{ s.status === "paused" ? "Пауза" : "В процессе" }}</span>
      </div>
    </div>
    <div class="workout-toolbar card">
      <span
        ><b>{{ completed }}</b> / {{ total }} подходов</span
      >
      <div class="progress-track grow">
        <i
          :style="{ width: (total ? (completed / total) * 100 : 0) + '%' }"
        ></i>
      </div>
      <button class="button secondary" @click="fit.pause">
        <component :is="s.status === 'paused' ? Play : Pause" :size="17" />{{
          s.status === "paused" ? "Продолжить" : "Пауза"
        }}
      </button>
    </div>
    <p v-if="message" class="notice error" role="alert">{{ message }}</p>
    <section
      v-for="(e, i) in s.exercises"
      :key="i"
      class="card active-exercise"
      :class="{ skipped: e.skipped }"
      @change="save"
      @input="save"
    >
      <div class="section-title">
        <div>
          <span class="eyebrow"
            >{{ e.exercise.muscle }} · {{ e.exercise.equipment }}</span
          >
          <h2>{{ e.exercise.name }}</h2>
          <p class="muted">
            {{ e.plan.sets }} × {{ e.plan.min }}–{{ e.plan.max }}
            {{ e.exercise.mode === "time" ? "сек" : "повторов" }} · отдых
            <input
              v-model.number="e.plan.rest"
              class="inline-number"
              type="number"
              min="0"
              max="600"
              aria-label="Отдых в секундах"
            />
            сек
          </p>
        </div>
        <button
          class="icon-btn"
          aria-label="Техника упражнения"
          @click="detail = e.exercise"
        >
          <Info :size="21" />
        </button>
      </div>
      <p
        v-if="
          e.exercise.mode === 'dumbbells' ||
          (e.exercise.mode === 'unilateral' &&
            e.exercise.equipment === 'Гантели')
        "
        class="notice"
      >
        Вес указывается для одной гантели; объём учитывает две.
      </p>
      <div class="exercise-tools">
        <button class="text-link" @click="detail = e.exercise">
          <Play :size="16" />Видео и техника
        </button>
        <button
          class="text-link"
          :disabled="!previous(e)"
          @click="copyPrevious(e)"
        >
          <Copy :size="15" />Прошлый вес
          {{ previous(e)?.sets.find((x) => x.done)?.weight ?? "—" }} кг</button
        ><button
          class="text-link"
          @click="
            e.skipped = !e.skipped;
            save();
          "
        >
          <SkipForward :size="15" />{{
            e.skipped ? "Вернуть" : "Пропустить"
          }}</button
        ><button class="text-link" @click="picker = i">Заменить</button
        ><button
          class="icon-btn"
          :disabled="i === 0"
          aria-label="Переместить выше"
          @click="move(i, -1)"
        >
          <ChevronUp :size="18" /></button
        ><button
          class="icon-btn"
          :disabled="i === s.exercises.length - 1"
          aria-label="Переместить ниже"
          @click="move(i, 1)"
        >
          <ChevronDown :size="18" />
        </button>
      </div>
      <template v-if="!e.skipped"
        ><div
          v-for="(set, j) in e.sets"
          :key="set.id"
          class="set-block"
          :class="{ done: set.done }"
        >
          <div class="set-main">
            <span class="set-index">{{ j + 1 }}</span><label
              v-if="!['bodyweight', 'time'].includes(e.exercise.mode)"
              >Вес, кг<input
                v-model.number="set.weight"
                type="number"
                inputmode="decimal"
                min="0"
                max="1000"
                step="0.5"
                placeholder="—"
                :aria-label="`Вес подхода ${j + 1}`" /></label
            ><label
              >{{
                e.exercise.mode === "time"
                  ? "Время, сек"
                  : e.exercise.mode === "unilateral"
                    ? "Левая, повт."
                    : "Повторения"
              }}<input
                v-model.number="set.reps"
                type="number"
                inputmode="numeric"
                min="0"
                max="1000"
                placeholder="—"
                :aria-label="`Повторы подхода ${j + 1}`" /></label
            ><label v-if="e.exercise.mode === 'unilateral'"
              >Правая, повт.<input
                v-model.number="set.rightReps"
                type="number"
                min="0"
                max="1000"
                placeholder="—" /></label
            ><label
              >RIR<input
                v-model.number="set.rir"
                type="number"
                min="0"
                max="10"
                aria-label="Запас повторений" /></label
            ><button
              class="set-check"
              :class="{ checked: set.done }"
              :aria-label="`${set.done ? 'Отменить' : 'Завершить'} подход ${j + 1}`"
              @click="complete(e, set)"
            >
              <Check :size="22" /></button
            ><button
              class="icon-btn"
              aria-label="Удалить подход"
              @click="
                e.sets.splice(j, 1);
                save();
              "
            >
              <Trash2 :size="17" />
            </button>
          </div>
          <details>
            <summary>Сложность, техника и заметка</summary>
            <div class="form-grid">
              <label
                >Оценка нагрузки<select v-model.number="set.effort">
                  <option
                    v-for="(text, k) in [
                      'Очень легко',
                      'Легко',
                      'Оптимально',
                      'Тяжело',
                      'Слишком тяжело',
                    ]"
                    :key="text"
                    :value="k + 1"
                  >
                    {{ text }}
                  </option>
                </select></label
              ><label
                >Комментарий<input
                  v-model="set.comment"
                  placeholder="Ощущения в подходе"
              /></label>
            </div>
            <div class="actions">
              <label class="check-label"
                ><input v-model="set.stable" type="checkbox" />Стабильная
                техника</label
              ><label class="check-label"
                ><input v-model="set.pain" type="checkbox" />Боль /
                дискомфорт</label
              >
            </div>
          </details>
          <p v-if="set.pain" class="error">
            Прекрати болезненное упражнение. Повышение нагрузки не
            рекомендуется.
          </p>
        </div>
        <button
          class="button secondary"
          @click="
            e.sets.push(newSet());
            save();
          "
        >
          <Plus :size="16" />Добавить подход
        </button>
        <div
          class="recommendation"
          :class="{ error: recommend(e).kind === 'pain' }"
        >
          <b>Следующий шаг</b>
          <p>{{ recommend(e).text }}</p>
          <label
            >Минимальный шаг, кг<input
              v-model.number="e.exercise.step"
              @change="fit.saveStep(e.exercise.id, e.exercise.step)"
              class="inline-number"
              type="number"
              min="0.1"
              max="50"
              step="0.1"
          /></label></div
      ></template>
    </section>
    <button class="button secondary full" @click="picker = -1">
      <Plus :size="18" />Добавить упражнение
    </button>
    <section class="card active-exercise" @change="save" @input="save">
      <div class="section-title">
        <h2>Кардио</h2>
        <Timer :size="23" />
      </div>
      <div class="form-grid three">
        <label
          >Вид кардио<input
            v-model="s.cardio.type"
            list="cardio-types"
          /><datalist id="cardio-types">
            <option
              v-for="t in [
                'Беговая дорожка',
                'Эллипсоид',
                'Велотренажёр',
                'Степпер',
                'Лестница',
                'Гребной тренажёр',
              ]"
              :key="t"
            >
              {{ t }}
            </option>
          </datalist></label
        ><label
          >Продолжительность, мин<input
            v-model.number="s.cardio.minutes"
            type="number"
            min="0"
            max="1440" /></label
        ><label
          >Скорость, км/ч<input
            v-model.number="s.cardio.speed"
            type="number"
            min="0"
            max="100"
            step="0.1" /></label
        ><label
          >Наклон, %<input
            v-model.number="s.cardio.incline"
            type="number"
            min="0"
            max="40"
            step="0.5" /></label
        ><label
          >Сопротивление<input
            v-model.number="s.cardio.resistance"
            type="number"
            min="0"
            max="100" /></label
        ><label
          >Дистанция, км<input
            v-model.number="s.cardio.distance"
            type="number"
            min="0"
            max="1000"
            step="0.1" /></label
        ><label
          >Средний пульс<input
            v-model.number="s.cardio.pulse"
            type="number"
            min="0"
            max="250" /></label
        ><label
          >Сложность<select v-model.number="s.cardio.effort">
            <option
              v-for="(text, i) in [
                'Очень легко',
                'Легко',
                'Оптимально',
                'Тяжело',
                'Слишком тяжело',
              ]"
              :key="text"
              :value="i + 1"
            >
              {{ text }}
            </option>
          </select></label
        ><label>Комментарий<input v-model="s.cardio.comment" /></label>
      </div>
      <label class="check-label"
        ><input v-model="s.cardio.recovered" type="checkbox" />Хорошо
        восстановилась после предыдущего кардио</label
      >
      <p class="notice">
        {{
          cardioRecommendation(
            fit.history
              .filter(
                (x) => x.cardio.type === s?.cardio.type && x.cardio.minutes > 0,
              )
              .map((x) => x.cardio),
          )
        }}
      </p>
    </section>
    <section class="card active-exercise" @change="save" @input="save">
      <h3>Как прошла тренировка?</h3>
      <div class="form-grid">
        <label
          >Общая сложность<select v-model.number="s.effort">
            <option
              v-for="(text, i) in [
                'Очень легко',
                'Легко',
                'Оптимально',
                'Тяжело',
                'Слишком тяжело',
              ]"
              :key="text"
              :value="i + 1"
            >
              {{ text }}
            </option>
          </select></label
        ><label
          >Заметка<input
            v-model="s.comment"
            placeholder="Что хочется запомнить"
        /></label>
      </div>
      <button class="button primary full" :disabled="busy" @click="finish">
        <CheckCheck :size="20" />Завершить тренировку
      </button>
    </section>
    <div v-if="rest > 0" class="rest-timer" role="status">
      <Timer :size="23" />
      <div>
        <small>ВРЕМЯ ОТДЫХА</small><strong>{{ clock(rest) }}</strong>
      </div>
      <button
        class="button secondary"
        @click="
          s.restUntil += 30000;
          save();
        "
      >
        +30 сек</button
      ><button
        class="icon-btn"
        aria-label="Пропустить отдых"
        @click="
          s.restUntil = 0;
          save();
        "
      >
        <SkipForward :size="22" />
      </button>
    </div>
  </template>
  <div v-else class="card empty">
    <h2>Всё готово для следующего шага</h2>
    <p>Выбери тренировку в своей программе.</p>
    <RouterLink to="/workouts" class="button primary">К тренировкам</RouterLink>
  </div>
  <ExerciseInfo
    v-if="detail"
    :exercise="detail"
    show-player
    @close="detail = null"
  /><Modal
    v-if="picker !== null"
    title="Выбери упражнение"
    @close="picker = null"
    ><div class="picker-list">
      <button v-for="e in fit.exercises" :key="e.id" @click="choose(e.id)">
        {{ e.name }}<small>{{ e.muscle }}</small>
      </button>
    </div></Modal
  >
</template>
