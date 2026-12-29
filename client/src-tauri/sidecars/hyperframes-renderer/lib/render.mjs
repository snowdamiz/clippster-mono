import fs from 'node:fs/promises';
import path from 'node:path';
import { createRenderJob, executeRenderJob } from '@hyperframes/producer';
import { withRenderSnapshot } from './render-snapshot.mjs';
import { evaluateVideo,measureAudio } from './eval.mjs';
import { restoreSourceAudio } from './source-audio.mjs';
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
export async function render({ projectDir, outputPath: requested, fps = 30, crf = 20, files, review, sourceAudio }, { signal, onProgress }) {
  const dir = path.dirname(requested);
  await fs.mkdir(dir, { recursive: true });
  const staging = await fs.mkdtemp(path.join(dir, '.clippster-export-'));
  try {
    const master = path.join(staging, 'master.mp4');
    const video = sourceAudio ? path.join(staging, 'picture.mp4') : master;
    const job = createRenderJob({ fps, quality: 'high', format: 'mp4', crf, logger: quiet });
    let last = -1;
    const audioCopied = await withRenderSnapshot(projectDir, files, async snapshot => {
      await executeRenderJob(job, snapshot, video, (current, message) => {
        const progress = Math.max(0, Math.min(1, current.progress / 100));
        if (progress - last >= 0.01 || current.status !== 'rendering') {
          last = progress;
          onProgress(progress * 0.9, current.status, message);
        }
      }, signal);
      if (job.status !== 'complete') throw new Error(job.error || `Render ${job.status}`);
      if (!sourceAudio) return false;
      onProgress(0.91, 'review', 'Checking the original soundtrack');
      return restoreSourceAudio(snapshot, sourceAudio, video, master, {
        duration: review?.duration ?? job.duration, fps, signal,
      });
    });

    const warnings = job.warnings.map(w => w.message ?? String(w));
    let loudness = null;
    if (sourceAudio) {
      if (!audioCopied) warnings.push('Converted the source audio to AAC for MP4 compatibility without adjusting volume.');
    } else {
      loudness = await normalizeLoudness(master, { signal }).catch(error => {
        if (signal?.aborted) throw error;
        warnings.push(`Loudness check skipped: ${error.message}`);
        return null;
      });
      if (loudness?.changed) warnings.push(loudness.note);
    }
    if (review) {
      onProgress(0.93, 'review', 'Decoding master and checking frames and audio');
      const report = await reviewExport(master, { ...review, fps }, { signal });
      for (const finding of report.findings) {
        if (sourceAudio && finding.code === 'loudness') continue;
        warnings.push(finding.message);
      }
    }
    signal?.throwIfAborted();
    const { size } = await fs.stat(master);
    const outputPath = await uniquePath(requested);
    await fs.rename(master, outputPath);
    return { outputPath, bytes: size, duration: job.duration ?? null, warnings, loudness, audioCopied };
  } finally {
    await fs.rm(staging, { recursive: true, force: true });
  }
}

export async function reviewExport(file,target,{signal}={}){
  const decode=await runFfmpeg(['-v','error','-xerror','-i',file,'-map','0:v:0','-map','0:a?','-f','null','-'],{signal});
  if(decode.code!==0)throw Error('The export failed to decode. '+decode.stderr.slice(-180));
  const report=await evaluateVideo({path:file,target},{signal});
  const {width,height,fps,duration}=report.format;
  if(width!==target.width||height!==target.height||Math.abs(fps-target.fps)>0.1||Math.abs(duration-target.duration)>Math.max(0.15,2/fps))
    throw Error('The encoded dimensions, frame rate or duration differ from the edit.');
  if(target.voice && (report.audio?.lufs==null||report.audio.lufs < -60))
    throw Error('Voiceover was requested but the exported mix is silent.');
  const problem=report.findings.find(f=>f.severity==='error' && ['blank','washout'].includes(f.code));
  if(problem)throw Error('Review the scene and export again. '+problem.message);
  return report;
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
