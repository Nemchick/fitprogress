import type { Exercise } from "./model";

export interface ExerciseVideo {
  exerciseId: string;
  exerciseName: string;
  youtubeId: string;
  durationSeconds: number;
  author: string;
  sourceTitle: string;
}

// Editorial content is separate from IndexedDB: existing profiles and historical
// exercise snapshots receive new demonstrations without rewriting personal data.
export const exerciseVideos: ExerciseVideo[] = [
  {
    exerciseId: "exercise-0",
    exerciseName: "Ягодичный мост со штангой",
    youtubeId: "aweBS7K71l8",
    durationSeconds: 17,
    author: "PureGym",
    sourceTitle: "How To Do A Barbell Hip Thrust",
  },
  {
    exerciseId: "exercise-1",
    exerciseName: "Жим ногами",
    youtubeId: "q4W4_VJbKW0",
    durationSeconds: 11,
    author: "PureGym",
    sourceTitle: "How To Do A 45 Degree Leg Press",
  },
  {
    exerciseId: "exercise-2",
    exerciseName: "Румынская тяга с гантелями",
    youtubeId: "6USOovx8pYI",
    durationSeconds: 16,
    author: "OPEX Fitness",
    sourceTitle: "Dumbbell Romanian Deadlift - OPEX Exercise Library",
  },
  {
    exerciseId: "exercise-3",
    exerciseName: "Разведение ног в тренажёре",
    youtubeId: "G_8LItOiZ0Q",
    durationSeconds: 16,
    author: "PureGym",
    sourceTitle: "How To Use The Seated Hip Abductor (Outer Thigh)",
  },
  {
    exerciseId: "exercise-4",
    exerciseName: "Сгибание ног в тренажёре",
    youtubeId: "SvBzpcYxS-E",
    durationSeconds: 25,
    author: "StrengthLog",
    sourceTitle: "Lying Leg Curl: Demonstration",
  },
  {
    exerciseId: "exercise-5",
    exerciseName: "Тяга верхнего блока к груди",
    youtubeId: "JGeRYIZdojU",
    durationSeconds: 14,
    author: "PureGym",
    sourceTitle: "How To Do A Lat Pulldown",
  },
  {
    exerciseId: "exercise-6",
    exerciseName: "Тяга горизонтального блока",
    youtubeId: "lJoozxC0Rns",
    durationSeconds: 16,
    author: "PureGym",
    sourceTitle: "How To Do A Seated Cable Row",
  },
  {
    exerciseId: "exercise-7",
    exerciseName: "Жим от груди в тренажёре",
    youtubeId: "CIykDiF4sfg",
    durationSeconds: 16,
    author: "PureGym",
    sourceTitle: "How To Do A Seated Chest Press",
  },
  {
    exerciseId: "exercise-8",
    exerciseName: "Разведение гантелей в стороны",
    youtubeId: "z-kOn7flIZg",
    durationSeconds: 16,
    author: "PureGym",
    sourceTitle: "How To Do Lateral Raises",
  },
  {
    exerciseId: "exercise-9",
    exerciseName: "Скручивания на пресс",
    youtubeId: "NnVhqMQRvmM",
    durationSeconds: 21,
    author: "PureGym",
    sourceTitle: "How to do an abdominal crunch (ab crunch)",
  },
  {
    exerciseId: "exercise-10",
    exerciseName: "Планка",
    youtubeId: "3QZlgJ40LfU",
    durationSeconds: 24,
    author: "Hospital for Special Surgery",
    sourceTitle: "Demonstration of a Forearm Plank",
  },
  {
    exerciseId: "exercise-11",
    exerciseName: "Приседания в тренажёре Смита",
    youtubeId: "aT-1WbC4YaI",
    durationSeconds: 26,
    author: "StrengthLog",
    sourceTitle: "Smith Machine Squat: Demonstration",
  },
  {
    exerciseId: "exercise-12",
    exerciseName: "Болгарские выпады",
    youtubeId: "8kvZmrlOo2M",
    durationSeconds: 19,
    author: "OPEX Fitness",
    sourceTitle: "Dumbbell Rear Foot Elevated Split Squat",
  },
  {
    exerciseId: "exercise-13",
    exerciseName: "Ягодичный мост",
    youtubeId: "tqp5XQPpTxY",
    durationSeconds: 21,
    author: "PureGym",
    sourceTitle: "How To Do A Glute Bridge",
  },
  {
    exerciseId: "exercise-14",
    exerciseName: "Отведение ноги назад в кроссовере",
    youtubeId: "SqO-VUEak2M",
    durationSeconds: 5,
    author: "PureGym",
    sourceTitle: "How To Do Cable Kickbacks",
  },
  {
    exerciseId: "exercise-15",
    exerciseName: "Разгибание ног в тренажёре",
    youtubeId: "4ZDm5EbiFI8",
    durationSeconds: 14,
    author: "PureGym",
    sourceTitle: "How To Do A Leg Extension",
  },
  {
    exerciseId: "exercise-16",
    exerciseName: "Отжимания от опоры",
    youtubeId: "yAbg3_pJKvw",
    durationSeconds: 22,
    author: "PureGym",
    sourceTitle: "How To Do An Incline Push Up",
  },
];

export function getExerciseVideo(
  exercise: Pick<Exercise, "id" | "name">,
): ExerciseVideo | undefined {
  return (
    exerciseVideos.find(
      (v) => v.exerciseId === exercise.id && v.exerciseName === exercise.name,
    ) ??
    exerciseVideos.find(
      (v) =>
        v.exerciseName.toLocaleLowerCase("ru-RU") ===
        exercise.name.trim().toLocaleLowerCase("ru-RU"),
    )
  );
}

export const videoWatchUrl = (video: ExerciseVideo) =>
  `https://www.youtube.com/watch?v=${video.youtubeId}`;
export function videoEmbedUrl(video: ExerciseVideo): string {
  const url = new URL(
    `https://www.youtube-nocookie.com/embed/${video.youtubeId}`,
  );
  url.search = new URLSearchParams({
    playsinline: "1",
    rel: "0",
    hl: "ru",
    autoplay: "1",
  }).toString();
  return url.toString();
}
export const videoDuration = (video: ExerciseVideo) =>
  `${Math.floor(video.durationSeconds / 60)}:${String(video.durationSeconds % 60).padStart(2, "0")}`;
