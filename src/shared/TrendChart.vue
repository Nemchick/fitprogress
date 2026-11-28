<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch } from "vue";
import { Chart, registerables } from "chart.js";
Chart.register(...registerables);
const props = defineProps<{
  labels: string[];
  values: (number | null)[];
  label: string;
  secondary?: number[];
  bar?: boolean;
}>();
const canvas = ref<HTMLCanvasElement>();
let chart: Chart | undefined;
function draw() {
  if (!canvas.value) return;
  chart?.destroy();
  chart = new Chart(canvas.value, {
    type: props.bar ? "bar" : "line",
    data: {
      labels: props.labels,
      datasets: [
        {
          label: props.label,
          data: props.values,
          borderColor: "#c5f277",
          backgroundColor: props.bar ? "#9abf60" : "#c5f27716",
          fill: !props.bar,
          tension: 0.35,
          pointRadius: 4,
          borderWidth: 2,
        },
        ...(props.secondary
          ? [
              {
                label: "Среднее за 7 дней",
                data: props.secondary,
                borderColor: "#9aa6ff",
                backgroundColor: "transparent",
                tension: 0.35,
                pointRadius: 0,
                borderDash: [5, 5],
              },
            ]
          : []),
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: !!props.secondary, labels: { color: "#92988b" } },
        tooltip: { mode: "index", intersect: false },
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { color: "#92988b", maxTicksLimit: 7 },
        },
        y: {
          beginAtZero: !!props.bar,
          grid: { color: "#92988b19" },
          ticks: { color: "#92988b" },
        },
      },
    },
  });
}
onMounted(draw);
watch(() => [props.labels, props.values, props.secondary, props.bar], draw, {
  deep: true,
});
onUnmounted(() => chart?.destroy());
</script>
<template>
  <div class="chart">
    <canvas ref="canvas" :aria-label="label" role="img"></canvas>
  </div>
</template>
