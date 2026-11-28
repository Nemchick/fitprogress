<script setup lang="ts">
import { ref, computed } from "vue";
import {
  Plus,
  Download,
  Upload,
  ShieldCheck,
  UserRound,
  Trash2,
  Heart,
  Check,
  Smartphone,
} from "lucide-vue-next";
import { useFit } from "../app/store";
import { repository } from "../repositories/database";
import {
  backupSchema,
  profileSchema,
  recoverySchema,
  uid,
  today,
  type Backup,
  type Profile,
  type Recovery,
} from "../entities/model";
import { csv } from "../services/calculations";
import Modal from "../shared/Modal.vue";
const fit = useFit(),
  profileEdit = ref<Profile | null>(null),
  newProfile = ref(false),
  importData = ref<Backup | null>(null),
  replace = ref(false),
  error = ref(""),
  success = ref(""),
  recoveryEdit = ref<Recovery | null>(null);
const reminder = computed(
  () =>
    Date.now() - Number(localStorage.getItem("fit-backup") || 0) > 7 * 86400000,
);
const nutrients = [
  { key: "calories", name: "Калорийность, ккал", max: 10000 },
  { key: "protein", name: "Белки, г", max: 500 },
  { key: "fat", name: "Жиры, г", max: 500 },
  { key: "carbs", name: "Углеводы, г", max: 1500 },
  { key: "steps", name: "Шаги", max: 100000 },
  { key: "sleep", name: "Сон, часов", max: 24 },
  { key: "creatine", name: "Креатин, г", max: 20 },
] as const;
const guidance = ref(
  JSON.parse(
    localStorage.getItem("fit-guidance-" + fit.selected) ||
      '{"calories":"1800–1900 ккал","protein":"115–135 г","creatine":"3–5 г","enabled":false}',
  ) as {
    calories: string;
    protein: string;
    creatine: string;
    enabled: boolean;
  },
);
function saveGuidance() {
  localStorage.setItem(
    "fit-guidance-" + fit.selected,
    JSON.stringify(guidance.value),
  );
}
function select(id: string) {
  fit.select(id);
  guidance.value = JSON.parse(
    localStorage.getItem("fit-guidance-" + id) ||
      '{"calories":"1800–1900 ккал","protein":"115–135 г","creatine":"3–5 г","enabled":false}',
  );
}
function edit(p?: Profile) {
  error.value = "";
  newProfile.value = !p;
  const now = new Date().toISOString();
  profileEdit.value = p
    ? JSON.parse(JSON.stringify(p))
    : {
        id: uid(),
        name: "",
        age: 22,
        height: 174,
        weekly: 3,
        goal: "Укрепление мышц",
        target: null,
        createdAt: now,
        updatedAt: now,
      };
}
async function saveProfile() {
  if (!profileEdit.value) return;
  if ((profileEdit.value.target as unknown) === "")
    profileEdit.value.target = null;
  const r = profileSchema.safeParse(profileEdit.value);
  if (!r.success) {
    error.value =
      "Проверь имя, возраст (14–100), рост (100–250), цель веса (30–300).";
    return;
  }
  if (newProfile.value) {
    await fit.addProfile(r.data.name, r.data.age, r.data.height);
    await fit.saveProfile({ ...r.data, id: fit.selected });
  } else await fit.saveProfile(r.data);
  profileEdit.value = null;
}
function download(content: string, name: string, type = "application/json") {
  const url = URL.createObjectURL(new Blob([content], { type })),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
async function backup() {
  download(
    JSON.stringify(await repository.export(), null, 2),
    `fitprogress-${today()}.json`,
  );
  localStorage.setItem("fit-backup", String(Date.now()));
  success.value = "Резервная копия выгружена. Сохрани её в надёжном месте.";
}
async function readImport(event: Event) {
  error.value = "";
  try {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    if (file.size > 50 * 1024 * 1024) throw new Error("Файл больше 50 МБ");
    const parsed = backupSchema.safeParse(JSON.parse(await file.text()));
    if (!parsed.success)
      throw new Error(
        "Файл не соответствует формату резервной копии FitProgress v2",
      );
    importData.value = parsed.data;
  } catch (e) {
    error.value = String(e);
  }
  (event.target as HTMLInputElement).value = "";
}
async function applyImport() {
  if (!importData.value) return;
  try {
    if (replace.value) await backup();
    await repository.import(importData.value, replace.value);
    await fit.load();
    importData.value = null;
    success.value =
      "Резервная копия восстановлена. Совпадающие ID обновлены без дубликатов.";
  } catch (e) {
    error.value = "Ошибка импорта: " + String(e);
  }
}
function exportSessions() {
  const rows: (string | number | null)[][] = [
    [
      "Дата",
      "Тренировка",
      "Упражнение",
      "Подход",
      "Вес одной единицы, кг",
      "Повторы / левая",
      "Правая",
      "RIR",
      "Боль",
      "Комментарий",
    ],
  ];
  for (const s of fit.history) {
    for (const e of s.exercises)
      for (const [i, t] of e.sets.entries())
        if (t.done)
          rows.push([
            s.startedAt,
            s.name,
            e.exercise.name,
            i + 1,
            t.weight,
            t.reps,
            t.rightReps,
            t.rir,
            t.pain ? "да" : "нет",
            t.comment,
          ]);
    if (s.cardio.minutes)
      rows.push([
        s.startedAt,
        s.name,
        "Кардио: " + s.cardio.type,
        s.cardio.minutes,
        s.cardio.speed,
        s.cardio.distance,
        null,
        null,
        "",
        s.cardio.comment,
      ]);
  }
  download(csv(rows), "fitprogress-workouts.csv", "text/csv;charset=utf-8");
}
function exportMeasurements() {
  download(
    csv([
      [
        "Дата",
        "Вес",
        "Талия",
        "Живот",
        "Ягодицы",
        "Бёдра",
        "Грудь",
        "Руки",
        "Комментарий",
      ],
      ...fit.myMeasurements.map((m) => [
        m.date,
        m.weight,
        m.waist,
        m.belly,
        m.glutes,
        m.hips,
        m.chest,
        m.arms,
        m.comment,
      ]),
    ]),
    "fitprogress-measurements.csv",
    "text/csv;charset=utf-8",
  );
}
function editRecovery(r?: Recovery) {
  const now = new Date().toISOString();
  recoveryEdit.value = r
    ? JSON.parse(JSON.stringify(r))
    : {
        id: uid(),
        profileId: fit.selected,
        date: today(),
        calories: 0,
        protein: 0,
        fat: 0,
        carbs: 0,
        steps: 0,
        sleep: 0,
        energy: 3,
        fatigue: 3,
        feeling: "",
        creatine: 0,
        enabled: nutrients.map((n) => n.key),
        createdAt: now,
        updatedAt: now,
      };
  error.value = "";
}
async function saveRecovery() {
  if (!recoveryEdit.value) return;
  const r = recoverySchema.safeParse(recoveryEdit.value);
  if (!r.success) {
    error.value =
      "Проверь значения: сон до 24 ч, энергия и усталость от 1 до 5, показатели неотрицательны.";
    return;
  }
  await fit.saveRecovery({ ...r.data, updatedAt: new Date().toISOString() });
  recoveryEdit.value = null;
}
async function removeProfile() {
  if (fit.active) {
    error.value = "Сначала заверши активную тренировку.";
    return;
  }
  if (
    fit.profile &&
    confirm(`Удалить профиль «${fit.profile.name}» и все его данные?`)
  )
    await fit.removeProfile(fit.selected);
}
</script>
<template>
  <div class="page-heading">
    <div>
      <div class="eyebrow">ПРОСТРАНСТВО, КОТОРОЕ ПОДХОДИТ ТЕБЕ</div>
      <h1>Профиль и настройки</h1>
      <p>Твои цели, привычки и данные.</p>
    </div>
    <button class="button primary" @click="edit()">
      <Plus :size="18" />Новый профиль
    </button>
  </div>
  <p v-if="error" class="notice error" role="alert">{{ error }}</p>
  <p v-if="success" class="notice" role="status">
    <Check :size="18" />{{ success }}
  </p>
  <div class="settings-grid">
    <section class="card settings-card">
      <div class="section-title">
        <h3>Локальные профили</h3>
        <UserRound :size="22" />
      </div>
      <button
        v-for="p in fit.profiles"
        :key="p.id"
        class="profile-row"
        :class="{ chosen: p.id === fit.selected }"
        @click="select(p.id)"
      >
        <span class="avatar">{{ p.name[0] }}</span>
        <div class="grow">
          <b>{{ p.name }}</b><small>{{ p.age }} лет · {{ p.height }} см</small>
        </div>
        <Check v-if="p.id === fit.selected" :size="20" />
      </button>
      <div v-if="fit.profile" class="profile-details">
        <p>
          <span>Цель</span><b>{{ fit.profile.goal }}</b>
        </p>
        <p>
          <span>Тренировок в неделю</span><b>{{ fit.profile.weekly }}</b>
        </p>
        <p><span>Приоритет</span><b>Ноги и ягодицы · начальный уровень</b></p>
        <div class="actions">
          <button class="button secondary" @click="edit(fit.profile)">
            Редактировать</button
          ><button
            class="icon-btn danger"
            aria-label="Удалить профиль"
            @click="removeProfile"
          >
            <Trash2 :size="19" />
          </button>
        </div>
      </div>
    </section>
    <section class="card settings-card">
      <div class="section-title">
        <h3>Твои данные под защитой</h3>
        <ShieldCheck :size="22" />
      </div>
      <p class="muted">
        Записи и фотографии хранятся в этом браузере. Очистка данных браузера
        удалит их. Между устройствами автоматической синхронизации нет.
      </p>
      <div v-if="reminder" class="notice">
        Время сохранить резервную копию: делай это хотя бы раз в неделю.
      </div>
      <button class="button primary full" @click="backup">
        <Download :size="18" />Скачать резервную копию JSON</button
      ><label class="button secondary full file-label"
        ><Upload :size="18" />Восстановить из JSON<input
          type="file"
          accept="application/json,.json"
          @change="readImport"
      /></label>
      <div class="actions">
        <button class="button secondary" @click="exportSessions">
          Тренировки CSV</button
        ><button class="button secondary" @click="exportMeasurements">
          Замеры CSV
        </button>
      </div>
      <small class="muted"
        >JSON содержит все профили и фотографии. CSV — только текущий
        профиль.</small
      >
    </section>
    <section class="card settings-card">
      <div class="section-title">
        <h3>Питание и восстановление</h3>
        <Heart :size="22" />
      </div>
      <p class="muted">
        Необязательный дневник, чтобы замечать связь между самочувствием и
        тренировками.
      </p>
      <button class="button secondary" @click="editRecovery()">
        <Plus :size="18" />Записать день</button
      ><button
        v-for="r in fit.myRecovery.slice(0, 7)"
        :key="r.id"
        class="recovery-row"
        @click="editRecovery(r)"
      >
        <b>{{
          new Date(r.date + "T12:00:00").toLocaleDateString("ru-RU")
        }}</b><span
          >{{ r.enabled.includes("sleep") ? r.sleep + " ч сна · " : "" }}Энергия
          {{ r.energy }}/5</span
        >
      </button>
      <div class="guidance" @change="saveGuidance">
        <label class="check-label"
          ><input v-model="guidance.enabled" type="checkbox" />Показывать
          предварительные ориентиры</label
        ><template v-if="guidance.enabled"
          ><label>Калорийность<input v-model="guidance.calories" /></label
          ><label>Белок<input v-model="guidance.protein" /></label
          ><label>Креатин<input v-model="guidance.creatine" /></label>
          <p class="tiny-note">
            Редактируемые предварительные ориентиры из твоего плана, не
            медицинское назначение. Креатин — только при отсутствии
            противопоказаний; индивидуальные потребности обсуждай со
            специалистом.
          </p></template
        >
      </div>
    </section>
    <section class="card settings-card">
      <div class="section-title">
        <h3>Всегда под рукой</h3>
        <Smartphone :size="22" />
      </div>
      <h2>Твой прогресс.<br />Даже без интернета.</h2>
      <p class="muted">
        После первого открытия приложение работает офлайн. На iPhone:
        «Поделиться» → «На экран Домой». На Android: меню браузера → «Установить
        приложение».
      </p>
      <div class="notice">
        Тренировка сохраняется после каждого изменения. Можно закрыть вкладку и
        вернуться позже.
      </div>
    </section>
  </div>
  <Modal
    v-if="profileEdit"
    :title="newProfile ? 'Создать профиль' : 'Редактировать профиль'"
    @close="profileEdit = null"
    ><form @submit.prevent="saveProfile">
      <label
        >Имя<input v-model="profileEdit.name" maxlength="60" required
      /></label>
      <div class="form-grid">
        <label
          >Возраст<input
            v-model.number="profileEdit.age"
            type="number"
            min="14"
            max="100"
            required /></label
        ><label
          >Рост, см<input
            v-model.number="profileEdit.height"
            type="number"
            min="100"
            max="250"
            required /></label
        ><label
          >Тренировок в неделю<input
            v-model.number="profileEdit.weekly"
            type="number"
            min="1"
            max="7"
            required /></label
        ><label
          >Целевой вес, кг<input
            v-model.number="profileEdit.target"
            type="number"
            min="30"
            max="300"
            step="0.1"
            placeholder="Необязательно"
        /></label>
      </div>
      <label>Личная цель<input v-model="profileEdit.goal" /></label>
      <p v-if="error" class="error">{{ error }}</p>
      <button class="button primary full">Сохранить профиль</button>
    </form></Modal
  >
  <Modal
    v-if="importData"
    title="Предпросмотр резервной копии"
    @close="importData = null"
    ><p>
      Создана {{ new Date(importData.exportedAt).toLocaleString("ru-RU") }}
    </p>
    <ul>
      <li>Профилей: {{ importData.profiles.length }}</li>
      <li>Тренировок: {{ importData.sessions.length }}</li>
      <li>Замеров: {{ importData.measurements.length }}</li>
      <li>Записей восстановления: {{ importData.recovery.length }}</li>
    </ul>
    <label class="check-label"
      ><input v-model="replace" type="checkbox" />Заменить все данные (сначала
      скачается текущая копия)</label
    >
    <p class="muted">
      При объединении записи с совпадающими ID обновляются, остальные
      сохраняются.
    </p>
    <button class="button primary full" @click="applyImport">
      {{ replace ? "Создать копию и заменить" : "Объединить данные" }}
    </button></Modal
  >
  <Modal
    v-if="recoveryEdit"
    title="Питание и восстановление"
    @close="recoveryEdit = null"
    ><form @submit.prevent="saveRecovery">
      <label
        >Дата<input v-model="recoveryEdit.date" type="date" required
      /></label>
      <div v-for="n in nutrients" :key="n.key" class="nutrient-row">
        <label class="check-label"
          ><input
            v-model="recoveryEdit.enabled"
            type="checkbox"
            :value="n.key"
          />{{ n.name }}</label
        ><input
          v-if="recoveryEdit.enabled.includes(n.key)"
          v-model.number="recoveryEdit[n.key]"
          :aria-label="n.name"
          type="number"
          min="0"
          :max="n.max"
          step="0.1"
        />
      </div>
      <div class="form-grid">
        <label
          >Энергия (1–5)<input
            v-model.number="recoveryEdit.energy"
            type="number"
            min="1"
            max="5" /></label
        ><label
          >Усталость (1–5)<input
            v-model.number="recoveryEdit.fatigue"
            type="number"
            min="1"
            max="5"
        /></label>
      </div>
      <label
        >Самочувствие<textarea v-model="recoveryEdit.feeling"></textarea>
      </label>
      <p v-if="error" class="error">{{ error }}</p>
      <button class="button primary full">Сохранить день</button>
    </form></Modal
  >
</template>
