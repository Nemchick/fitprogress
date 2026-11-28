<script setup lang="ts">
import { computed, ref, watch, onMounted, onUnmounted } from "vue";
import { Play, Dumbbell, ExternalLink, WifiOff } from "lucide-vue-next";
import type { Exercise } from "../entities/model";
import {
  getExerciseVideo,
  videoWatchUrl,
  videoEmbedUrl,
  videoDuration,
} from "../entities/exerciseVideos";
const props = defineProps<{ exercise: Exercise; showPlayer?: boolean }>();
const video = computed(() => getExerciseVideo(props.exercise));
const requested = ref(false),
  online = ref(navigator.onLine);
const opened = computed(() => props.showPlayer || requested.value);
const connection = () => (online.value = navigator.onLine);
watch(
  () => props.exercise.id,
  () => (requested.value = false),
);
onMounted(() => {
  window.addEventListener("online", connection);
  window.addEventListener("offline", connection);
});
onUnmounted(() => {
  window.removeEventListener("online", connection);
  window.removeEventListener("offline", connection);
});
</script>

<template>
  <section
    v-if="video"
    class="exercise-video"
    aria-label="Видео техники упражнения"
  >
    <div class="section-title">
      <h3>Посмотри движение</h3>
      <span class="video-duration">{{ videoDuration(video) }}</span>
    </div>
    <div class="video-screen">
      <iframe
        v-if="opened && online"
        :src="videoEmbedUrl(video)"
        :title="`Видео: ${exercise.name}`"
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        allowfullscreen
        referrerpolicy="strict-origin-when-cross-origin"
      ></iframe>
      <button
        v-else
        class="video-cover"
        :disabled="!online"
        @click="requested = true"
      >
        <Dumbbell
          class="video-cover-art"
          :size="95"
          :stroke-width="1"
          aria-hidden="true"
        />
        <span class="video-play"
          ><Play v-if="online" :size="25" fill="currentColor" /><WifiOff
            v-else
            :size="25"
        /></span>
        <strong>{{
          online ? "Смотреть видео техники" : "Для видео нужен интернет"
        }}</strong>
        <span>{{ exercise.name }} · {{ videoDuration(video) }}</span>
      </button>
    </div>
    <div class="video-source">
      <span>{{ video.author }} · короткая демонстрация</span
      ><a
        :href="videoWatchUrl(video)"
        :title="video.sourceTitle"
        target="_blank"
        rel="noopener noreferrer"
        >Открыть на YouTube<ExternalLink :size="15"
      /></a>
    </div>
    <p class="tiny-note">
      {{
        opened && online
          ? "Если плеер не запускается, открой ролик на YouTube. "
          : ""
      }}Подсказки на русском — ниже. Для просмотра видео нужен интернет.
    </p>
  </section>
  <div v-else class="exercise-illustration">
    <Dumbbell :size="78" :stroke-width="1" /><span>{{ exercise.muscle }}</span>
  </div>
</template>
