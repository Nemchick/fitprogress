<script setup lang="ts">
import { ref, computed } from "vue";
import { useRouter } from "vue-router";
import {
  Play,
  Plus,
  Dumbbell,
  Search,
  Copy,
  Pencil,
  Trash2,
  BookOpen,
  Clock3,
} from "lucide-vue-next";
import { useFit } from "../app/store";
import {
  uid,
  type WorkoutDay,
  type Exercise,
  type Session,
} from "../entities/model";
import { db } from "../repositories/database";
import Modal from "../shared/Modal.vue";
import ExerciseInfo from "../features/ExerciseInfo.vue";
import { elapsed, volume } from "../services/calculations";
const fit = useFit(),
  router = useRouter();
const tab = ref("program"),
  search = ref(""),
  muscle = ref(""),
  equipment = ref(""),
  difficulty = ref(""),
  detail = ref<Exercise | null>(null),
  editing = ref<WorkoutDay | null>(null),
  historyDetail = ref<Session | null>(null),
  week = ref(1),
  error = ref("");
const weekdays = [
  "Воскресенье",
  "Понедельник",
  "Вторник",
  "Среда",
  "Четверг",
  "Пятница",
  "Суббота",
];
const filtered = computed(() =>
  fit.exercises.filter(
    (e) =>
      e.name.toLowerCase().includes(search.value.toLowerCase()) &&
      (!muscle.value || e.muscle === muscle.value) &&
      (!equipment.value || e.equipment === equipment.value) &&
      (!difficulty.value || e.difficulty === difficulty.value),
  ),
);
function edit(d?: WorkoutDay, copy = false) {
  const now = new Date().toISOString();
  editing.value = d
    ? JSON.parse(
        JSON.stringify({
          ...d,
          ...(copy ? { id: uid(), name: d.name + " — копия" } : {}),
        }),
      )
    : {
        id: uid(),
        profileId: fit.selected,
        program: "Моя программа",
        name: "Новая тренировка",
        weekday: 1,
        exercises: [],
        cardio: "Беговая дорожка",
        cardioMinutes: 20,
        createdAt: now,
        updatedAt: now,
      };
  error.value = "";
}
async function saveDay() {
  if (!editing.value) return;
  if (
    !editing.value.name.trim() ||
    !editing.value.program.trim() ||
    !editing.value.exercises.length
  ) {
    error.value = "Укажи название и добавь хотя бы одно упражнение.";
    return;
  }
  if (editing.value.exercises.some((e) => e.min > e.max)) {
    error.value = "Нижняя граница повторений должна быть не больше верхней.";
    return;
  }
  await fit.saveDay(editing.value);
  editing.value = null;
}
async function start(d: WorkoutDay) {
  await fit.start(d, week.value);
  await router.push("/active");
}
async function remove(d: WorkoutDay) {
  if (confirm(`Удалить «${d.name}» из программы? История сохранится.`)) {
    await db.days.delete(d.id);
    await fit.load();
  }
}
function addExercise(id: string) {
  editing.value?.exercises.push({
    exerciseId: id,
    sets: 3,
    min: 12,
    max: 15,
    rest: 90,
  });
}
async function deleteSession(s: Session) {
  if (confirm("Удалить эту запись из истории?")) {
    await db.sessions.delete(s.id);
    historyDetail.value = null;
    await fit.load();
  }
}
async function saveHistory() {
  if (!historyDetail.value) return;
  await fit.saveSession(historyDetail.value);
  historyDetail.value = null;
  await fit.load();
}
</script>
<template>
  <div class="page-heading">
    <div>
      <div class="eyebrow">ДВИЖЕНИЕ С ЦЕЛЬЮ</div>
      <h1>Тренировки</h1>
      <p>Твой план. Твой ритм. Твоя сила.</p>
    </div>
    <button class="button primary" @click="edit()">
      <Plus :size="18" />Создать тренировку
    </button>
  </div>
  <div class="tabs">
    <button :class="{ active: tab === 'program' }" @click="tab = 'program'">
      <Dumbbell :size="18" />Моя программа</button
    ><button :class="{ active: tab === 'library' }" @click="tab = 'library'">
      <BookOpen :size="18" />Библиотека</button
    ><button :class="{ active: tab === 'history' }" @click="tab = 'history'">
      <Clock3 :size="18" />История
    </button>
  </div>
  <template v-if="tab === 'program'"
    ><div class="notice">
      <span>Адаптация первого месяца</span
      ><select v-model.number="week" aria-label="Неделя адаптации">
        <option :value="1">1-я неделя · 2 подхода</option>
        <option :value="2">2-я неделя · до 3 подходов</option>
        <option :value="3">3-я неделя · 3 подхода</option>
        <option :value="4">4-я неделя · постепенная прогрессия</option>
      </select>
    </div>
    <div class="workout-grid">
      <section
        v-for="(d, i) in fit.myDays"
        :key="d.id"
        class="card workout-card"
      >
        <div class="section-title">
          <span class="tag">{{ weekdays[d.weekday] }}</span>
          <div>
            <button
              class="icon-btn"
              aria-label="Копировать тренировку"
              @click="edit(d, true)"
            >
              <Copy :size="17" /></button
            ><button
              class="icon-btn"
              aria-label="Редактировать тренировку"
              @click="edit(d)"
            >
              <Pencil :size="17" /></button
            ><button
              class="icon-btn"
              aria-label="Удалить тренировку"
              @click="remove(d)"
            >
              <Trash2 :size="17" />
            </button>
          </div>
        </div>
        <div class="workout-visual" :class="'visual-' + (i % 3)">
          <Dumbbell :size="74" :stroke-width="1" /><span>{{
            i === 1 ? "UPPER BODY" : "LOWER BODY"
          }}</span>
        </div>
        <span class="eyebrow">{{ d.program }}</span>
        <h2>{{ d.name }}</h2>
        <p class="muted">
          Разминка 5–10 мин · {{ d.exercises.length }} упражнений
        </p>
        <div class="exercise-list">
          <button
            v-for="(p, j) in d.exercises"
            :key="j"
            @click="
              detail = fit.exercises.find((e) => e.id === p.exerciseId) || null
            "
          >
            <span>{{
              fit.exercises.find((e) => e.id === p.exerciseId)?.name
            }}</span><small
              >{{ week === 1 ? Math.min(2, p.sets) : p.sets }} × {{ p.min }}–{{
                p.max
              }}</small
            >
          </button>
        </div>
        <div class="cardio-note">
          Кардио · {{ d.cardioMinutes }} мин<br /><small>{{ d.cardio }}</small>
        </div>
        <button class="button primary full" @click="start(d)">
          <Play :size="17" />{{
            fit.active ? "Продолжить тренировку" : "Начать тренировку"
          }}
        </button>
      </section>
    </div>
    <div v-if="!fit.myDays.length" class="card empty">
      Создай тренировочный день и добавь упражнения из библиотеки.
    </div></template
  >
  <template v-if="tab === 'library'"
    ><div class="filters">
      <label class="search-box"
        ><Search :size="19" /><input
          v-model="search"
          placeholder="Найти упражнение"
          aria-label="Поиск упражнений" /></label
      ><select v-model="muscle" aria-label="Группа мышц">
        <option value="">Все группы мышц</option>
        <option
          v-for="m in [...new Set(fit.exercises.map((e) => e.muscle))]"
          :key="m"
        >
          {{ m }}
        </option></select
      ><select v-model="equipment" aria-label="Оборудование">
        <option value="">Любое оборудование</option>
        <option
          v-for="m in [...new Set(fit.exercises.map((e) => e.equipment))]"
          :key="m"
        >
          {{ m }}
        </option></select
      ><select v-model="difficulty" aria-label="Сложность">
        <option value="">Любая сложность</option>
        <option>Начальный</option>
      </select>
    </div>
    <div class="library-grid">
      <button
        v-for="e in filtered"
        :key="e.id"
        class="card library-card"
        @click="detail = e"
      >
        <div class="library-icon">
          <Dumbbell :size="38" :stroke-width="1.2" />
        </div>
        <div>
          <small class="eyebrow">{{ e.muscle }}</small>
          <h3>{{ e.name }}</h3>
          <p>{{ e.equipment }} · {{ e.difficulty }}</p>
          <span class="library-video-label"
            ><Play :size="14" />Видео и техника</span
          >
        </div>
      </button>
    </div>
    <p v-if="!filtered.length" class="empty">
      Ничего не найдено. Измени фильтры.
    </p></template
  >
  <template v-if="tab === 'history'"
    ><div class="history-calendar card">
      <span
        v-for="n in new Date(
          new Date().getFullYear(),
          new Date().getMonth() + 1,
          0,
        ).getDate()"
        :key="n"
        :class="{
          trained: fit.history.some(
            (s) =>
              new Date(s.startedAt).getDate() === n &&
              new Date(s.startedAt).getMonth() === new Date().getMonth() &&
              new Date(s.startedAt).getFullYear() === new Date().getFullYear(),
          ),
        }"
        >{{ n }}</span><small>Тренировки в текущем месяце</small>
    </div>
    <div v-if="!fit.history.length" class="card empty">
      <Clock3 :size="36" />
      <h3>Здесь будет твоя история</h3>
      <p>Заверши первую тренировку — каждый подход сохранится.</p>
    </div>
    <button
      v-for="s in fit.history"
      :key="s.id"
      class="card history-row"
      @click="historyDetail = JSON.parse(JSON.stringify(s))"
    >
      <Dumbbell :size="24" />
      <div class="grow">
        <h3>{{ s.name }}</h3>
        <p>
          {{
            new Date(s.startedAt).toLocaleDateString("ru-RU", {
              day: "numeric",
              month: "long",
              year: "numeric",
            })
          }}
        </p>
      </div>
      <b>{{ Math.round(elapsed(s) / 60) }} мин</b
      ><span
        >{{ s.exercises.filter((e) => !e.skipped).length }} упражнений</span
      >
    </button></template
  >
  <ExerciseInfo v-if="detail" :exercise="detail" @close="detail = null" />
  <Modal v-if="editing" title="Конструктор тренировки" @close="editing = null"
    ><form @submit.prevent="saveDay">
      <label
        >Название программы<input v-model="editing.program" required /></label
      ><label
        >Название тренировочного дня<input
          v-model="editing.name"
          required /></label
      ><label
        >День недели<select v-model.number="editing.weekday">
          <option v-for="(d, i) in weekdays" :key="d" :value="i">
            {{ d }}
          </option>
        </select></label
      >
      <h3>Упражнения</h3>
      <div
        v-for="(p, i) in editing.exercises"
        :key="i"
        class="builder-exercise"
      >
        <div class="section-title">
          <strong>{{
            fit.exercises.find((e) => e.id === p.exerciseId)?.name
          }}</strong><button
            type="button"
            class="icon-btn"
            aria-label="Удалить упражнение"
            @click="editing.exercises.splice(i, 1)"
          >
            <Trash2 :size="17" />
          </button>
        </div>
        <div class="form-grid four">
          <label
            >Подходы<input
              v-model.number="p.sets"
              type="number"
              min="1"
              max="10"
              required /></label
          ><label
            >От повторов<input
              v-model.number="p.min"
              type="number"
              min="1"
              max="300"
              required /></label
          ><label
            >До повторов<input
              v-model.number="p.max"
              type="number"
              min="1"
              max="300"
              required /></label
          ><label
            >Отдых, сек<input
              v-model.number="p.rest"
              type="number"
              min="0"
              max="600"
              required
          /></label>
        </div>
      </div>
      <label
        >Добавить упражнение<select
          aria-label="Добавить упражнение"
          value=""
          @change="
            addExercise(($event.target as HTMLSelectElement).value);
            ($event.target as HTMLSelectElement).value = '';
          "
        >
          <option value="" disabled>Выбери из библиотеки</option>
          <option v-for="e in fit.exercises" :key="e.id" :value="e.id">
            {{ e.name }}
          </option>
        </select></label
      >
      <div class="form-grid">
        <label>Кардио<input v-model="editing.cardio" /></label
        ><label
          >Продолжительность, мин<input
            v-model.number="editing.cardioMinutes"
            type="number"
            min="0"
            max="180"
        /></label>
      </div>
      <p v-if="error" class="error">{{ error }}</p>
      <button class="button primary full">Сохранить тренировку</button>
    </form></Modal
  >
  <Modal
    v-if="historyDetail"
    :title="historyDetail.name"
    @close="historyDetail = null"
    ><form @submit.prevent="saveHistory">
      <p>
        {{ new Date(historyDetail.startedAt).toLocaleString("ru-RU") }} ·
        {{ Math.round(elapsed(historyDetail) / 60) }} мин
      </p>
      <section
        v-for="(e, i) in historyDetail.exercises"
        :key="i"
        class="builder-exercise"
      >
        <h3>{{ e.exercise.name }} {{ e.skipped ? "· пропущено" : "" }}</h3>
        <div v-for="(s, j) in e.sets" :key="s.id" class="history-set">
          <span>{{ j + 1 }}</span><label
            >кг<input
              v-model.number="s.weight"
              type="number"
              min="0"
              max="1000"
              step="0.1" /></label
          ><label
            >{{ e.exercise.mode === "time" ? "сек" : "повторы"
            }}<input
              v-model.number="s.reps"
              type="number"
              min="0"
              max="1000" /></label
          ><label v-if="e.exercise.mode === 'unilateral'"
            >правая<input
              v-model.number="s.rightReps"
              type="number"
              min="0"
              max="1000" /></label
          ><label class="check-label"
            ><input v-model="s.done" type="checkbox" />Выполнен</label
          >
        </div>
        <p class="muted">Объём: {{ volume(e) }} кг</p>
      </section>
      <h3>Кардио</h3>
      <div class="form-grid">
        <label>Вид<input v-model="historyDetail.cardio.type" /></label
        ><label
          >Минуты<input
            v-model.number="historyDetail.cardio.minutes"
            type="number"
            min="0"
            max="1440"
        /></label>
      </div>
      <label
        >Общая сложность<select v-model.number="historyDetail.effort">
          <option
            v-for="(t, i) in [
              'Очень легко',
              'Легко',
              'Оптимально',
              'Тяжело',
              'Слишком тяжело',
            ]"
            :key="t"
            :value="i + 1"
          >
            {{ t }}
          </option>
        </select></label
      ><label
        >Комментарий<textarea v-model="historyDetail.comment"></textarea>
      </label>
      <div class="actions">
        <button class="button primary">Сохранить изменения</button
        ><button
          type="button"
          class="button danger"
          @click="deleteSession(historyDetail)"
        >
          Удалить запись
        </button>
      </div>
    </form></Modal
  >
</template>
