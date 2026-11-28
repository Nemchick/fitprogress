<script setup lang="ts">
import { computed } from "vue";
import { Dumbbell } from "lucide-vue-next";
import type { Exercise } from "../entities/model";
import { useFit } from "../app/store";
import { recommend, volume } from "../services/calculations";
import Modal from "../shared/Modal.vue";
const props = defineProps<{ exercise: Exercise }>();
defineEmits<{ close: [] }>();
const fit = useFit();
const past = computed(() =>
  fit.history.flatMap((s) =>
    s.exercises
      .filter((e) => e.exercise.id === props.exercise.id)
      .map((e) => ({ date: s.startedAt, e })),
  ),
);
</script>
<template>
  <Modal :title="exercise.name" @close="$emit('close')"
    ><div class="exercise-illustration">
      <Dumbbell :size="78" :stroke-width="1" /><span>{{
        exercise.muscle
      }}</span>
    </div>
    <div class="chips">
      <span>{{ exercise.muscle }}</span><span>{{ exercise.equipment }}</span
      ><span>{{ exercise.difficulty }}</span>
    </div>
    <h3>Техника</h3>
    <p>{{ exercise.technique }}</p>
    <h3>Частые ошибки</h3>
    <p>{{ exercise.mistakes }}</p>
    <p class="muted">Дополнительно: {{ exercise.secondary }}</p>
    <h3>Альтернативы</h3>
    <p>{{ exercise.alternatives.join(" · ") }}</p>
    <h3>Следующий шаг</h3>
    <p>
      {{
        past[0]
          ? recommend(past[0].e).text
          : "Начни с комфортной нагрузки, уделяя внимание технике."
      }}
    </p>
    <h3>Твоя история</h3>
    <p v-if="!past.length" class="muted">
      После первой тренировки здесь появятся результаты.
    </p>
    <div v-for="p in past" :key="p.date" class="history-line">
      <b>{{ new Date(p.date).toLocaleDateString("ru-RU") }}</b><span>{{
        p.e.sets
          .filter((s) => s.done)
          .map(
            (s) =>
              `${s.weight ?? "—"} кг × ${s.reps ?? "—"}${s.rightReps !== null ? "/" + s.rightReps : ""}`,
          )
          .join(" · ")
      }}</span
      ><small>Объём: {{ volume(p.e) }} кг</small>
    </div>
    <p v-if="past.length" class="notice">
      Лучший вес:
      {{
        Math.max(
          ...past.flatMap((p) =>
            p.e.sets.filter((s) => s.done).map((s) => s.weight || 0),
          ),
        )
      }}
      кг · лучший объём: {{ Math.max(...past.map((p) => volume(p.e))) }} кг
    </p></Modal
  >
</template>
