<script setup lang="ts">
import { ref, computed } from "vue";
import { Plus, Pencil, Trash2, Scale, Camera } from "lucide-vue-next";
import { useFit } from "../app/store";
import {
  uid,
  today,
  measurementSchema,
  type Measurement,
} from "../entities/model";
import { db } from "../repositories/database";
import { movingAverage, weightChange } from "../services/calculations";
import Modal from "../shared/Modal.vue";
import TrendChart from "../shared/TrendChart.vue";
const fit = useFit(),
  editing = ref<Measurement | null>(null),
  field =
    ref<
      keyof Pick<
        Measurement,
        "weight" | "waist" | "belly" | "glutes" | "hips" | "chest" | "arms"
      >
    >("weight"),
  error = ref(""),
  photoConsent = ref(false);
const fields = [
  { key: "weight", name: "Вес", unit: "кг" },
  { key: "waist", name: "Талия", unit: "см" },
  { key: "belly", name: "Живот", unit: "см" },
  { key: "glutes", name: "Ягодицы", unit: "см" },
  { key: "hips", name: "Бёдра", unit: "см" },
  { key: "chest", name: "Грудь", unit: "см" },
  { key: "arms", name: "Руки", unit: "см" },
] as const;
const entries = computed(() =>
    fit.myMeasurements.filter((m) => m[field.value] !== null),
  ),
  values = computed(() => entries.value.map((m) => m[field.value])),
  average = computed(() =>
    movingAverage(fit.myMeasurements).map((x) => x.value),
  );
function edit(m?: Measurement) {
  const iso = new Date().toISOString();
  editing.value = m
    ? JSON.parse(JSON.stringify(m))
    : {
        id: uid(),
        profileId: fit.selected,
        date: today(),
        weight: null,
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
      };
  photoConsent.value = !!m?.photo;
  error.value = "";
}
async function save() {
  if (!editing.value) return;
  for (const f of fields)
    if ((editing.value[f.key] as unknown) === "") editing.value[f.key] = null;
  const result = measurementSchema.safeParse(editing.value);
  if (!result.success || fields.every((f) => editing.value![f.key] === null)) {
    error.value =
      "Заполни хотя бы один показатель положительным числом до 400.";
    return;
  }
  await fit.saveMeasurement({
    ...result.data,
    updatedAt: new Date().toISOString(),
  });
  editing.value = null;
}
async function remove(m: Measurement) {
  if (confirm("Удалить этот замер?")) {
    await db.measurements.delete(m.id);
    await fit.load();
  }
}
async function photo(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0];
  if (!file || !editing.value || !photoConsent.value) return;
  if (file.size > 3 * 1024 * 1024 || !file.type.startsWith("image/")) {
    error.value = "Выбери изображение до 3 МБ.";
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    if (editing.value) editing.value.photo = String(reader.result);
  };
  reader.readAsDataURL(file);
}
</script>
<template>
  <div class="page-heading">
    <div>
      <div class="eyebrow">ЗАБОТА О СЕБЕ В ЦИФРАХ</div>
      <h1>Вес и замеры</h1>
      <p>Замечай изменения, которые важны именно тебе.</p>
    </div>
    <button class="button primary" @click="edit()">
      <Plus :size="18" />Добавить замер
    </button>
  </div>
  <div class="stat-grid">
    <section class="card stat">
      <div class="stat-label">Начальный вес <Scale :size="19" /></div>
      <div class="stat-number">
        {{ fit.myMeasurements.find((m) => m.weight !== null)?.weight ?? "—" }}
        <span>кг</span>
      </div>
      <small>Твоя точка отсчёта</small>
    </section>
    <section class="card stat">
      <div class="stat-label">Текущий вес</div>
      <div class="stat-number">
        {{
          fit.myMeasurements.filter((m) => m.weight !== null).at(-1)?.weight ??
          "—"
        }}
        <span>кг</span>
      </div>
      <small>Последний замер</small>
    </section>
    <section class="card stat">
      <div class="stat-label">Целевой вес</div>
      <div class="stat-number">
        {{ fit.profile?.target ?? "—" }} <span>кг</span>
      </div>
      <small>Настраивается в профиле</small>
    </section>
    <section class="card stat">
      <div class="stat-label">Изменение за месяц</div>
      <div class="stat-number">
        {{ weightChange(fit.myMeasurements, 30)?.toFixed(1) ?? "—" }}
        <span>кг</span>
      </div>
      <small
        >Неделя:
        {{ weightChange(fit.myMeasurements, 7)?.toFixed(1) ?? "—" }} кг</small
      >
    </section>
  </div>
  <section class="card chart-card">
    <div class="section-title">
      <h3>Динамика показателей</h3>
      <select v-model="field" aria-label="Показатель замеров">
        <option v-for="f in fields" :key="f.key" :value="f.key">
          {{ f.name }}, {{ f.unit }}
        </option>
      </select>
    </div>
    <TrendChart
      v-if="entries.length"
      :labels="entries.map((m) => m.date)"
      :values="values"
      :label="fields.find((f) => f.key === field)!.name"
      :secondary="field === 'weight' ? average : undefined"
    />
    <div v-else class="empty">
      <Scale :size="36" />
      <h3>Твоя отправная точка — здесь</h3>
      <p>Добавь первый замер. График появится по твоим данным.</p>
    </div>
    <p class="tiny-note">
      Вес меняется день ото дня. Для тенденции используй среднее за 7 дней;
      оценивай также объёмы, силу и самочувствие.
    </p>
  </section>
  <section class="card table-card">
    <h3>История замеров</h3>
    <div v-if="!fit.myMeasurements.length" class="empty">Пока нет записей</div>
    <div class="table-scroll">
      <table v-if="fit.myMeasurements.length">
        <thead>
          <tr>
            <th>Дата</th>
            <th v-for="f in fields" :key="f.key">{{ f.name }}, {{ f.unit }}</th>
            <th>Заметка</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="m in [...fit.myMeasurements].reverse()" :key="m.id">
            <td>
              {{ new Date(m.date + "T12:00:00").toLocaleDateString("ru-RU") }}
            </td>
            <td v-for="f in fields" :key="f.key">{{ m[f.key] ?? "—" }}</td>
            <td>{{ m.comment }}</td>
            <td>
              <button
                class="icon-btn"
                aria-label="Редактировать замер"
                @click="edit(m)"
              >
                <Pencil :size="16" /></button
              ><button
                class="icon-btn"
                aria-label="Удалить замер"
                @click="remove(m)"
              >
                <Trash2 :size="16" />
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
  <Modal v-if="editing" title="Записать замеры" @close="editing = null"
    ><form @submit.prevent="save">
      <label
        >Дата<input v-model="editing.date" type="date" :max="today()" required
      /></label>
      <div class="form-grid">
        <label v-for="f in fields" :key="f.key"
          >{{ f.name }}, {{ f.unit
          }}<input
            v-model.number="editing[f.key]"
            type="number"
            min="0.1"
            max="400"
            step="0.1"
            inputmode="decimal"
            placeholder="Необязательно"
        /></label>
      </div>
      <label
        >Комментарий<textarea
          v-model="editing.comment"
          placeholder="Как ты себя чувствуешь?"
        ></textarea></label
      ><label class="check-label"
        ><input
          v-model="photoConsent"
          type="checkbox"
          @change="!photoConsent && (editing.photo = null)"
        />Согласна хранить фото локально на этом устройстве и включать в
        резервные копии</label
      ><label v-if="photoConsent" class="file-label"
        ><Camera :size="19" />Фото прогресса (до 3 МБ)<input
          type="file"
          accept="image/*"
          @change="photo" /></label
      ><img
        v-if="editing.photo"
        :src="editing.photo"
        class="progress-photo"
        alt="Личное фото прогресса"
      />
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <button class="button primary full">Сохранить замер</button>
    </form></Modal
  >
</template>
