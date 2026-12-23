import { openAnalysisVideo } from '@/services/auto-framing/video';
import { createLocalFaceDetector } from '@/services/auto-framing/detector';
import { peaks, type Signal } from './analysis';
import { bounds, sourceStart, type Sequence } from './sequence';

export async function measure(
  s: Sequence,
  resolve: (id: string) => { path: string; url: string },
  signal: AbortSignal,
  progress: (message: string) => void
) {
  const detector = await createLocalFaceDetector();
  const { duration } = bounds(s);
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 180;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const signals: Signal[][] = [];
  try {
    for (const a of s.angles) {
      signal.throwIfAborted();
      const start = sourceStart(s, a),
        { path, url } = resolve(a.id);
      progress('Reading ' + a.name);
      const audio = await peaks(
        a.micId ? resolve(a.micId).path : path,
        a.micId ? 0 : start,
        duration,
        10,
        signal
      ).catch((e) => {
        if (a.micId)
          throw Error('Cannot read the assigned microphone for ' + a.name + ': ' + String(e));
        return [];
      });
      signal.throwIfAborted();
      const media = await openAnalysisVideo(url, signal);
      try {
        let previous: Uint8ClampedArray | undefined;
        const values: Signal[] = [];
        for (let i = 0; i < Math.ceil(duration * 2); i++) {
          signal.throwIfAborted();
          await media.seek(start + i * 0.5);
          ctx.drawImage(media.video, 0, 0, 320, 180);
          const pixels = ctx.getImageData(0, 0, 320, 180).data;
          const box = detector.detect(canvas).detections[0]?.boundingBox;
          let delta = 0,
            expression = 0,
            count = 0;
          if (previous) {
            for (let y = 0; y < 180; y += 2)
              for (let x = 0; x < 320; x += 2) {
                const j = (y * 320 + x) * 4;
                const change = Math.abs(previous[j + 1] - pixels[j + 1]);
                delta += change;
                if (
                  box &&
                  x > box.originX &&
                  x < box.originX + box.width &&
                  y > box.originY + 0.5 * box.height &&
                  y < box.originY + box.height
                ) {
                  expression += change;
                  count++;
                }
              }
          }
          const motion = delta / 14400;
          const level = audio.slice(i * 5, i * 5 + 5).reduce((sum, x) => sum + x, 0) / 5;
          values.push({
            level,
            face: box ? Math.min(1, box.width / 90) : 0,
            motion: Math.min(1, motion / 32),
            reaction: count ? Math.min(1, Math.max(0, expression / count - motion) / 40) : 0,
          });
          previous = pixels;
          if (i % 4 === 0) {
            progress(a.name + ' · ' + Math.floor(((i * 0.5) / duration) * 100) + '%');
            await new Promise((r) => setTimeout(r, 0));
          }
        }
        const max = values.reduce((m, x) => Math.max(m, x.level), 0.01);
        for (const x of values) x.level /= max;
        signals.push(values);
      } finally {
        media.close();
      }
    }
    return signals;
  } finally {
    detector.close();
  }
}
