// Decode a video into small grayscale frames with ffmpeg, for whole-video measurements
// (cuts, frozen or washed-out stretches, screen-recording activity). No browser needed.
import { spawn } from 'node:child_process';

export const ffmpegBin = () => process.env.HYPERFRAMES_FFMPEG_PATH || 'ffmpeg';

/** Run ffmpeg and collect stdout as a Buffer and stderr as text. */
export function runFfmpeg(args, { signal } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(ffmpegBin(), ['-nostdin', '-hide_banner', ...args], { signal, windowsHide: true });
    const chunks = [];
    let stderr = '';
    child.stdout.on('data', (chunk) => chunks.push(chunk));
    child.stderr.on('data', (data) => (stderr = (stderr + data).slice(-200_000)));
    child.on('error', reject);
    child.on('close', (code) => resolve({ code, stdout: Buffer.concat(chunks), stderr }));
  });
}

/** Width, height, fps, duration and whether there is an audio stream. */
export async function probeVideo(path, { signal } = {}) {
  const { stderr } = await runFfmpeg(['-i', path], { signal });
  const video = /Stream #\S+.*Video: .*?(\d{2,5})x(\d{2,5})/.exec(stderr);
  const fps = /, ([\d.]+) (?:fps|tbr)/.exec(stderr);
  const duration = /Duration: (\d+):(\d+):([\d.]+)/.exec(stderr);
  if (!video) throw new Error(`No video stream in ${path}`);
  return {
    width: Number(video[1]),
    height: Number(video[2]),
    fps: fps ? Number(fps[1]) : 30,
    duration: duration ? Number(duration[1]) * 3600 + Number(duration[2]) * 60 + Number(duration[3]) : 0,
    hasAudio: /Stream #\S+.*Audio:/.test(stderr),
  };
}

/**
 * Grayscale frames at `width`×`height`, `fps` per second (the source rate when omitted).
 * Returns { width, height, fps, frames: Uint8Array[] }.
 */
export async function grayFrames(path, { width = 64, height = 36, fps, start, duration, signal } = {}) {
  const args = [];
  if (start) args.push('-ss', String(start));
  if (duration) args.push('-t', String(duration));
  const filters = [fps ? `fps=${fps}` : null, `scale=${width}:${height}:flags=area`, 'format=gray'].filter(Boolean);
  args.push('-i', path, '-an', '-vf', filters.join(','), '-f', 'rawvideo', 'pipe:1');
  const { code, stdout, stderr } = await runFfmpeg(args, { signal });
  if (code !== 0) throw new Error(stderr.trim().split('\n').pop() || `ffmpeg exited with ${code}`);
  const size = width * height;
  const frames = [];
  for (let offset = 0; offset + size <= stdout.length; offset += size) frames.push(stdout.subarray(offset, offset + size));
  const rate = fps ?? (await probeVideo(path, { signal })).fps;
  return { width, height, fps: rate, frames };
}

/** Mean and standard deviation of a gray frame. */
export function frameStats(frame) {
  let sum = 0;
  let squares = 0;
  for (const value of frame) {
    sum += value;
    squares += value * value;
  }
  const mean = sum / frame.length;
  return { mean, std: Math.sqrt(Math.max(0, squares / frame.length - mean * mean)) };
}

/** Mean absolute difference between two gray frames (0–255). */
export function frameDiff(a, b) {
  let total = 0;
  for (let i = 0; i < a.length; i++) total += Math.abs(a[i] - b[i]);
  return total / a.length;
}
