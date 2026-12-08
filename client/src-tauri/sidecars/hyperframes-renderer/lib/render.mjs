import fs from 'node:fs/promises';
import path from 'node:path';
import { createRenderJob, executeRenderJob } from '@hyperframes/producer';
import { withRenderSnapshot } from './render-snapshot.mjs';
import { measureAudio } from './eval.mjs';
import { runFfmpeg } from './video-frames.mjs';

const quiet = { info() {}, debug() {}, warn: (m) => console.error(m), error: (m) => console.error(m) };

/** `name.mp4`, or `name (2).mp4` and so on when the file exists, so exports never overwrite. */
async function uniquePath(requested) {
  const { dir, name, ext } = path.parse(requested);
  for (let n = 1; ; n++) {
    const candidate = path.join(dir, n === 1 ? `${name}${ext}` : `${name} (${n})${ext}`);
    try {
      await fs.access(candidate);
    } catch {
      return candidate;
    }
  }
}

/** Render the workspace's index.html to an MP4, reporting progress as 0..1. */
export async function render({ projectDir, outputPath: requested, fps = 30, crf = 20, files }, { signal, onProgress }) {
  await fs.mkdir(path.dirname(requested), { recursive: true });
  const outputPath = await uniquePath(requested);
  const job = createRenderJob({ fps, quality: 'high', format: 'mp4', crf, logger: quiet });
  let last = -1;
  await withRenderSnapshot(projectDir, files, snapshot => executeRenderJob(
    job,
    snapshot,
    outputPath,
    (current, message) => {
      const progress = Math.max(0, Math.min(1, current.progress / 100));
      if (progress - last >= 0.01 || current.status !== 'rendering') {
        last = progress;
        onProgress(progress, current.status, message);
      }
    },
    signal
  ));
  if (job.status !== 'complete') throw new Error(job.error || `Render ${job.status}`);
  const warnings = job.warnings.map((w) => w.message ?? String(w));
  const loudness = await normalizeLoudness(outputPath, { signal }).catch((error) => {
    warnings.push(`Loudness check skipped: ${error.message}`);
    return null;
  });
  if (loudness?.changed) warnings.push(loudness.note);
  const { size } = await fs.stat(outputPath);
  return { outputPath, bytes: size, duration: job.duration ?? null, warnings, loudness };
}

export const TARGET_LUFS = -14;
const MAX_LIFT_DB = 24;

/**
 * Bring a finished export's sound to about -14 LUFS (where social platforms play it) when it is
 * far off: quieter than -18 or louder than -10. Video is copied untouched; the audio gets a gain
 * and a -1 dBFS peak limiter. Near-silent exports (below -60 LUFS) are left alone.
 */
export async function normalizeLoudness(file, { signal } = {}) {
  const { lufs } = await measureAudio(file, { signal });
  if (lufs == null || lufs < -60 || (lufs >= -18 && lufs <= -10)) return { lufs, changed: false };
  const gain = Math.max(-20, Math.min(MAX_LIFT_DB, TARGET_LUFS - lufs));
  const temporary = `${file}.loudness${path.extname(file)}`;
  const { code, stderr } = await runFfmpeg(
    ['-v', 'error', '-y', '-i', file, '-map', '0', '-c:v', 'copy', '-af', `volume=${gain.toFixed(1)}dB,alimiter=limit=0.89:level=false`, '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', temporary],
    { signal }
  );
  if (code !== 0) {
    await fs.rm(temporary, { force: true });
    throw new Error(stderr.trim().split('\n').pop() || 'ffmpeg failed');
  }
  await fs.rename(temporary, file);
  const after = (await measureAudio(file, { signal })).lufs;
  return { lufs: after, before: lufs, changed: true, note: `Adjusted the sound from ${lufs} to ${after} LUFS.` };
}
