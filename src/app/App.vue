<script setup lang="ts">
import { ref, onMounted } from "vue";
import { RouterLink, RouterView, useRoute } from "vue-router";
import {
  LayoutDashboard,
  Dumbbell,
  ChartNoAxesCombined,
  Ruler,
  UserRound,
  Sun,
  Moon,
  WifiOff,
  Flame,
  ChevronDown,
} from "lucide-vue-next";
import { useFit } from "./store";
import { db } from "../repositories/database";
import { registerSW } from "virtual:pwa-register";
const fit = useFit(),
  route = useRoute();
const light = ref(localStorage.getItem("fit-theme") === "light"),
  online = ref(navigator.onLine),
  update = ref(false);
const refresh = registerSW({
  onNeedRefresh() {
    update.value = true;
  },
});
const nav = [
  { path: "/", name: "Главная", icon: LayoutDashboard },
  { path: "/workouts", name: "Тренировки", icon: Dumbbell },
  { path: "/progress", name: "Прогресс", icon: ChartNoAxesCombined },
  { path: "/measurements", name: "Замеры", icon: Ruler },
  { path: "/profile", name: "Профиль", icon: UserRound },
];
function theme() {
  light.value = !light.value;
  localStorage.setItem("fit-theme", light.value ? "light" : "dark");
  void db.settings.put({
    id: "fit-theme",
    value: light.value ? "light" : "dark",
    updatedAt: new Date().toISOString(),
  });
  document.documentElement.classList.toggle("light", light.value);
}
onMounted(() => {
  document.documentElement.classList.toggle("light", light.value);
  void fit.init();
  window.addEventListener("online", () => (online.value = true));
  window.addEventListener("offline", () => (online.value = false));
});
</script>
<template>
  <div class="app-shell">
    <aside class="sidebar">
      <RouterLink to="/" class="brand"
        ><span class="brand-symbol">f<span>p</span></span
        >FitProgress<span class="brand-dot">.</span></RouterLink
      >
      <div class="sidebar-caption">ТВОЁ ПРОСТРАНСТВО РОСТА</div>
      <nav>
        <RouterLink
          v-for="item in nav"
          :key="item.path"
          :to="item.path"
          :class="{ selected: route.path === item.path }"
          ><component :is="item.icon" :size="21" /><span>{{ item.name }}</span
          ><span v-if="route.path === item.path" class="nav-marker"></span
        ></RouterLink>
      </nav>
      <div class="sidebar-bottom">
        <div class="mini-motivation">
          <Flame :size="24" /><strong
            >Маленькие шаги.<br />Большие перемены.</strong
          >
          <p>Твой прогресс начинается<br />с заботы о себе.</p>
        </div>
        <button class="theme-button" @click="theme">
          <component :is="light ? Moon : Sun" :size="18" />{{
            light ? "Тёмная тема" : "Светлая тема"
          }}
        </button>
        <div class="version">FITPROGRESS · ЛИЧНЫЙ ТРЕКЕР</div>
      </div>
    </aside>
    <div class="main-shell">
      <header class="topbar">
        <div class="breadcrumb">
          Моё пространство <span>/</span>
          <b>{{
            route.path === "/active"
              ? "Тренировка"
              : nav.find((n) => n.path === route.path)?.name
          }}</b>
        </div>
        <RouterLink to="/profile" class="profile-chip"
          ><span class="avatar">{{ fit.profile?.name[0] || "К" }}</span>
          <div>
            <strong>{{ fit.profile?.name }}</strong><small
              >Личный профиль</small
            >
          </div>
          <ChevronDown :size="16"
        /></RouterLink>
      </header>
      <main v-if="fit.ready">
        <div v-if="!online" class="notice">
          <WifiOff :size="18" /> Офлайн · все записи сохраняются на устройстве
        </div>
        <div v-if="update" class="notice">
          Доступна новая версия
          <button @click="refresh(true)">Обновить приложение</button>
        </div>
        <div v-if="fit.error" class="notice error" role="alert">
          {{ fit.error }}
        </div>
        <RouterView /><RouterLink
          v-if="fit.active && route.path != '/active'"
          to="/active"
          class="active-banner"
          ><Dumbbell :size="20" /> Тренировка сохранена — продолжить</RouterLink
        >
        <footer class="page-footer">
          <span>Сильнее с каждым днём.</span
          ><span>Твой темп. Твой прогресс.</span>
        </footer>
      </main>
      <main v-else>
        <p class="empty">{{ fit.error || "Готовим твоё пространство…" }}</p>
      </main>
    </div>
    <nav class="mobile-nav">
      <RouterLink
        v-for="item in nav"
        :key="item.path"
        :to="item.path"
        :class="{ selected: route.path === item.path }"
        ><component :is="item.icon" :size="21" /><span>{{
          item.name
        }}</span></RouterLink
      >
    </nav>
  </div>
</template>
