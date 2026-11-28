import { createApp } from "vue";
import { createPinia } from "pinia";
import { createRouter, createWebHashHistory } from "vue-router";
import App from "./App.vue";
import Dashboard from "../pages/Dashboard.vue";
import "../shared/style.css";
const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: "/", component: Dashboard },
    { path: "/workouts", component: () => import("../pages/Workouts.vue") },
    { path: "/progress", component: () => import("../pages/Progress.vue") },
    {
      path: "/measurements",
      component: () => import("../pages/Measurements.vue"),
    },
    { path: "/profile", component: () => import("../pages/Profile.vue") },
    { path: "/active", component: () => import("../pages/ActiveWorkout.vue") },
    { path: "/:pathMatch(.*)*", redirect: "/" },
  ],
});
createApp(App).use(createPinia()).use(router).mount("#app");
