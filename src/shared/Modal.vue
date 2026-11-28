<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { X } from "lucide-vue-next";
defineProps<{ title: string }>();
const emit = defineEmits<{ close: [] }>();
const panel = ref<HTMLElement>();
let previous: Element | null = null;
function key(e: KeyboardEvent) {
  if (e.key === "Escape") emit("close");
  if (e.key === "Tab") {
    const els = panel.value?.querySelectorAll<HTMLElement>(
      "button,input,select,textarea,a[href]",
    );
    if (!els?.length) return;
    const first = els[0],
      last = els[els.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }
}
onMounted(() => {
  previous = document.activeElement;
  document.body.style.overflow = "hidden";
  document.addEventListener("keydown", key);
  panel.value?.querySelector<HTMLElement>("input,button")?.focus();
});
onUnmounted(() => {
  document.body.style.overflow = "";
  document.removeEventListener("keydown", key);
  if (previous instanceof HTMLElement) previous.focus();
});
</script>
<template>
  <Teleport to="body"
    ><div class="modal-backdrop" @click.self="emit('close')">
      <section
        ref="panel"
        class="modal"
        role="dialog"
        aria-modal="true"
        :aria-label="title"
      >
        <header>
          <h2>{{ title }}</h2>
          <button class="icon-btn" aria-label="Закрыть" @click="emit('close')">
            <X :size="22" />
          </button>
        </header>
        <slot />
      </section></div
  ></Teleport>
</template>
