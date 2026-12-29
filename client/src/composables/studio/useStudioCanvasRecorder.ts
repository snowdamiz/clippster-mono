import { ref } from 'vue';
import { invoke } from '@tauri-apps/api/core';
import type { StudioRecordingResult } from '@/types/studio';

export interface StudioCanvasRecorderOptions {
  canvas: HTMLCanvasElement;
  fps: number;
  width: number;
  height: number;
  micDeviceId: string | null;
  micVolume: number;
  shareAudioVolume: number;
  displayStream: MediaStream | null;
  mediaVideo: HTMLVideoElement | null;
  onDraw: () => void;
}

export function useStudioCanvasRecorder() {
  const isRecording = ref(false);
  const elapsedSeconds = ref(0);

  let mediaRecorder: MediaRecorder | null = null;
  const drafts = () => navigator.storage.getDirectory().then(root =>
    root.getDirectoryHandle('studio-recordings', { create: true }));
  let pending = Promise.resolve();
  let draftName = '';

  async function saveDraft(name: string): Promise<StudioRecordingResult> {
    const directory = await drafts();
    const draft = await directory.getDirectoryHandle(name);
    const parts: File[] = [];
    for await (const [key, handle] of draft.entries()) {
      if (handle.kind === 'file' && key.endsWith('.part')) {
        const file = await (handle as FileSystemFileHandle).getFile();
        if (file.size) parts.push(file);
      }
    }
    if (!parts.length) throw new Error('Recording has no saved frames');
    const file = new Blob(parts.sort((a, b) => a.name.localeCompare(b.name)));
    const bytes = Array.from(new Uint8Array(await file.arrayBuffer()));
    const result = await invoke<StudioRecordingResult>('studio_save_recording', { bytes });
    await directory.removeEntry(name, { recursive: true });
    return result;
  }

  async function recover(): Promise<StudioRecordingResult | null> {
    const directory = await drafts();
    for await (const [name, handle] of directory.entries()) {
      if (handle.kind === 'directory' && name.endsWith('.webm') &&
          window.confirm('Recover your unfinished Studio recording?')) return saveDraft(name);
    }
    return null;
  }
  let timerInterval: ReturnType<typeof setInterval> | null = null;
  let audioContext: AudioContext | null = null;
  let micGainNode: GainNode | null = null;
  let shareGainNode: GainNode | null = null;
  let micStream: MediaStream | null = null;

  function stopTimer() {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
  }

  function cleanupAudio() {
    micStream?.getTracks().forEach((track) => track.stop());
    micStream = null;
    micGainNode = null;
    shareGainNode = null;
    if (audioContext) {
      audioContext.close().catch(() => undefined);
      audioContext = null;
    }
  }

  function setMicVolume(volume: number) {
    if (micGainNode) micGainNode.gain.value = volume / 100;
  }

  function setShareAudioVolume(volume: number) {
    if (shareGainNode) shareGainNode.gain.value = volume / 100;
  }

  function pickMimeType(): string {
    const candidates = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
    return candidates.find((type) => MediaRecorder.isTypeSupported(type)) ?? 'video/webm';
  }

  function connectShareAudio(
    ctx: AudioContext,
    destination: MediaStreamAudioDestinationNode,
    displayStream: MediaStream | null,
    mediaVideo: HTMLVideoElement | null,
    shareAudioVolume: number
  ) {
    const shareGain = ctx.createGain();
    shareGain.gain.value = shareAudioVolume / 100;
    shareGain.connect(destination);
    shareGainNode = shareGain;

    if (displayStream?.getAudioTracks().length) {
      const shareSource = ctx.createMediaStreamSource(displayStream);
      shareSource.connect(shareGain);
      return;
    }

    if (mediaVideo && typeof (mediaVideo as HTMLVideoElement & { captureStream?: () => MediaStream }).captureStream === 'function') {
      try {
        const mediaStream = (mediaVideo as HTMLVideoElement & { captureStream: () => MediaStream }).captureStream();
        if (mediaStream.getAudioTracks().length) {
          const mediaSource = ctx.createMediaStreamSource(mediaStream);
          mediaSource.connect(shareGain);
        }
      } catch {
        // Media element may not expose audio via captureStream.
      }
    }
  }

  async function start(options: StudioCanvasRecorderOptions): Promise<void> {
    if (isRecording.value) return;

    options.canvas.width = options.width;
    options.canvas.height = options.height;

    // Resizing clears the canvas. Paint once before capture, then use StudioPreview's compositor loop.
    options.onDraw();

    const videoStream = options.canvas.captureStream(options.fps);
    audioContext = new AudioContext();
    const destination = audioContext.createMediaStreamDestination();
    const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];

    if (options.micDeviceId) {
      try {
        micStream = await navigator.mediaDevices.getUserMedia({
          audio: { deviceId: { exact: options.micDeviceId } },
        });
        const micSource = audioContext.createMediaStreamSource(micStream);
        micGainNode = audioContext.createGain();
        micGainNode.gain.value = options.micVolume / 100;
        micSource.connect(micGainNode);
        micGainNode.connect(destination);
      } catch (err) {
        console.warn('[StudioCanvasRecorder] Mic capture failed:', err);
      }
    }

    connectShareAudio(
      audioContext,
      destination,
      options.displayStream,
      options.mediaVideo,
      options.shareAudioVolume
    );

    if (destination.stream.getAudioTracks().length) {
      tracks.push(...destination.stream.getAudioTracks());
    }

    const combined = new MediaStream(tracks);
    const mimeType = pickMimeType();
    mediaRecorder = new MediaRecorder(combined, { mimeType });
    draftName = crypto.randomUUID() + '.webm';
    const folder = await (await drafts()).getDirectoryHandle(draftName, { create: true });
    let index = 0;
    pending = Promise.resolve();
    mediaRecorder.ondataavailable = ({ data }) => {
      if (!data.size) return;
      pending = pending.then(async () => {
        const file = await folder.getFileHandle(String(index++).padStart(10, '0') + '.part', { create: true });
        const writer = await file.createWritable();
        await writer.write(data);
        await writer.close();
      });
      void pending.catch(error => console.error('Recording write failed', error));
    };

    mediaRecorder.start(1000);
    isRecording.value = true;
    elapsedSeconds.value = 0;
    timerInterval = setInterval(() => {
      elapsedSeconds.value += 1;
    }, 1000);
  }

  async function stop(): Promise<StudioRecordingResult | null> {
    if (!isRecording.value || !mediaRecorder) return null;

    stopTimer();
    isRecording.value = false;

    const recorder = mediaRecorder;
    mediaRecorder = null;

    await new Promise<void>((resolve) => {
      recorder.onstop = () => resolve();
      if (recorder.state !== 'inactive') recorder.stop();
      else resolve();
    });

    cleanupAudio();

    await pending;
    return saveDraft(draftName);
  }

  function dispose() {
    stopTimer();
    if (mediaRecorder && mediaRecorder.state !== 'inactive') {
      mediaRecorder.stop();
    }
    mediaRecorder = null;
    isRecording.value = false;
    cleanupAudio();
  }

  return {
    isRecording,
    elapsedSeconds,
    start,
    stop,
    dispose,
    recover,
    setMicVolume,
    setShareAudioVolume,
  };
}
