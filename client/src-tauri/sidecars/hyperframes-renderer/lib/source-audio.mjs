import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { resolveInside } from './workspace.mjs';
import { runFfmpeg } from './video-frames.mjs';

const exec = promisify(execFile);
const copyCodecs = new Set(['aac', 'alac', 'mp3', 'ac3', 'eac3']);

async function inspect(file, signal) {
  const { stdout } = await exec(process.env.HYPERFRAMES_FFPROBE_PATH || 'ffprobe', [
    '-v', 'error', '-show_entries',
    'stream=codec_type,codec_name,sample_rate,channels,start_time,duration:format=duration',
    '-of', 'json', file,
  ], { signal, windowsHide: true });
  const { streams, format } = JSON.parse(stdout);
  const audio = streams.find(s => s.codec_type === 'audio');
  if (!audio) throw Error('The original soundtrack is missing. Check the linked video.');
  return { audio, duration: Number(format.duration) };
}

async function packetHash(file, signal) {
  const result = await runFfmpeg([
    '-v', 'error', '-i', file, '-map', '0:a:0', '-c:a', 'copy', '-f', 'hash', '-hash', 'sha256', '-',
  ], { signal });
  if (result.code || !result.stdout.length) throw Error('Could not check the original audio packets.');
  return result.stdout.toString().trim();
}

/** Only the editor can establish timeline continuity. Verify the actual linked media and mux
 * its first audio track without gain, resampling or encoder delay. Never shorten the video to
 * match a short audio track or truncate the last packet of a complete source. */
export async function restoreSourceAudio(snapshot, relative, video, output, { duration, fps, signal }) {
  if (!/^assets\/media\/[\w-]+\.[a-z0-9]+$/i.test(relative)) throw Error('Invalid linked audio source.');
  const source = resolveInside(snapshot, relative);
  const { audio, duration: originalDuration } = await inspect(source, signal);
  const tolerance = 0.5 / fps + 0.001;
  if (!Number.isFinite(originalDuration) || !(Math.abs(originalDuration - duration) <= tolerance))
    throw Error('The linked video duration changed. Relink the original before exporting.');

  const copy = copyCodecs.has(audio.codec_name);
  const result = await runFfmpeg([
    '-v', 'error', '-xerror', '-i', video, '-i', source,
    '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy',
    ...(copy ? ['-c:a', 'copy'] : ['-c:a', 'aac', '-b:a', '256k']),
    '-movflags', '+faststart', output,
  ], { signal });
  if (result.code !== 0) throw Error('Could not preserve source audio. ' + result.stderr.slice(-240));

  const after = await inspect(output, signal);
  if (!(Math.abs(after.duration - originalDuration) <= tolerance))
    throw Error('Export duration differs from the original video.');
  if (copy) {
    const sameFormat = ['codec_name', 'sample_rate', 'channels'].every(key => audio[key] === after.audio[key]);
    const sameTiming = ['start_time', 'duration'].every(key =>
      audio[key] == null || Math.abs(Number(audio[key]) - Number(after.audio[key])) <= 0.001);
    if (!sameFormat || !sameTiming || await packetHash(source, signal) !== await packetHash(output, signal))
      throw Error('The exported audio does not match the original track.');
  }
  return copy;
}
