// Optional live editorial check. Kept outside CI: YouTube availability is external
// and must not prevent an offline-capable app from building.
import { exerciseVideos } from "../src/entities/exerciseVideos.ts";
let failed = false;
for (let i = 0; i < exerciseVideos.length; i += 3) {
  await Promise.all(
    exerciseVideos.slice(i, i + 3).map(async (video) => {
      try {
        const url = `https://www.youtube.com/watch?v=${video.youtubeId}`;
        const response = await fetch(
          `https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`,
          { signal: AbortSignal.timeout(20000) },
        );
        if (!response.ok) throw new Error(`oEmbed HTTP ${response.status}`);
        const metadata = await response.json();
        if (metadata.author_name !== video.author)
          throw new Error("Unexpected author");
        const page = await fetch(url, { signal: AbortSignal.timeout(20000) });
        const html = await page.text();
        const match = html.match(
          /var ytInitialPlayerResponse = (.*?);<\/script>/s,
        );
        if (!match) throw new Error("Player metadata unavailable");
        const player = JSON.parse(match[1]);
        if (
          player.playabilityStatus?.status !== "OK" ||
          !player.playabilityStatus?.playableInEmbed
        )
          throw new Error("Playback or embedding unavailable");
        const seconds = Number(player.videoDetails?.lengthSeconds);
        if (Math.abs(seconds - video.durationSeconds) > 1)
          throw new Error(`Duration changed: ${seconds}s`);
        console.log(
          JSON.stringify({
            exercise: video.exerciseId,
            id: video.youtubeId,
            author: metadata.author_name,
            title: metadata.title,
            seconds,
            embeddable: true,
          }),
        );
      } catch (error) {
        failed = true;
        console.error(video.exerciseId, error.message);
      }
    }),
  );
}
if (failed) process.exitCode = 1;
