import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { it, expect } from 'vitest';
import { estimateOffset } from './analysis';

const ffmpeg = 'src-tauri/target/debug/ffmpeg.exe';
// Independently decode both sides at the desktop peak cache's sample rate
// and bin size. AAC encoding deliberately changes the signal and gain.
it.skipIf(!existsSync(ffmpeg))(
  'matches a delayed, transcoded microphone against the reference',
  () => {
    const input = [
      '-f',
      'lavfi',
      '-i',
      'anoisesrc=color=pink:duration=20:sample_rate=48000:seed=10,volume=0.4+0.3*sin(2*t*t+4*t):eval=frame',
    ];
    const decode = ['-ac', '1', '-ar', '8000', '-f', 's16le', 'pipe:1'];
    const run = (args: string[], input?: Buffer) =>
      execFileSync(ffmpeg, ['-v', 'error', ...args], { input, maxBuffer: 4 * 1024 * 1024 });
    const bins = (pcm: Buffer) =>
      Array.from({ length: Math.floor(pcm.length / 160) }, (_, i) => {
        let peak = 0;
        for (let j = 0; j < 160; j += 2)
          peak = Math.max(peak, Math.abs(pcm.readInt16LE(i * 160 + j)) / 32768);
        return peak;
      });
    const original = bins(run([...input, ...decode]));
    const encoded = run([
      ...input,
      '-af',
      'adelay=1370,volume=0.4',
      '-c:a',
      'aac',
      '-b:a',
      '96k',
      '-f',
      'adts',
      'pipe:1',
    ]);
    const candidate = bins(run(['-f', 'aac', '-i', 'pipe:0', ...decode], encoded));
    // Raw ADTS includes one 1024-sample frame of encoder priming.
    const offset = estimateOffset(original, candidate);
    expect(offset).not.toBeNull();
    expect(Math.abs(offset! - (1.37 + 1024 / 48000))).toBeLessThan(0.02);
  }
);
