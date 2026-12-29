import { openAnalysisVideo } from "@/services/auto-framing/video";
import type { CaptionWord } from "../types/timeline";
import { detectFacecamInFrames } from "./clip-analysis";
import type { PreviewClip } from "./preview";
import type { ClipTemplateState } from "./types";

export interface PreviewSource {
	url: string;
	/** Seconds into the video where the clip starts. */
	start: number;
	duration: number;
	title: string;
	words: CaptionWord[];
	/** Areas the user already set, which skip face detection. */
	regions?: ClipTemplateState["regions"] | null;
}

const PREVIEW_SECONDS = 8;
const FRAMES_PER_SECOND = 10;
/** Enough for a facecam crop at thumbnail size, small enough to hold every frame in memory. */
const FRAME_LONG_SIDE = 720;

/**
 * Reads the first seconds of a clip once and keeps them as small frames, which every
 * thumbnail then shares. Calls `onUpdate` with a first frame, again when the facecam is
 * found, and as the rest arrives. Aborting the signal frees the frames.
 */
export async function recordPreviewClip(
	source: PreviewSource,
	signal: AbortSignal,
	onUpdate: (clip: PreviewClip) => void,
): Promise<void> {
	const media = await openAnalysisVideo(source.url, signal);
	const { video } = media;
	const frames: { time: number; image: ImageBitmap }[] = [];
	signal.addEventListener("abort", () => frames.splice(0).forEach(({ image }) => image.close()), { once: true });
	try {
		const scale = Math.min(1, FRAME_LONG_SIDE / Math.max(video.videoWidth, video.videoHeight));
		const stage = {
			width: Math.max(1, Math.round(video.videoWidth * scale)),
			height: Math.max(1, Math.round(video.videoHeight * scale)),
		};
		const duration = Math.max(0.5, Math.min(PREVIEW_SECONDS, source.duration));
		let regions = source.regions ?? { facecam: null, gameplay: null };

		const capture = async () => {
			const time = video.currentTime - source.start;
			const image = await createImageBitmap(video, { resizeWidth: stage.width, resizeHeight: stage.height });
			if (signal.aborted) image.close();
			else frames.push({ time, image });
		};
		const publish = () =>
			onUpdate({
				title: source.title,
				duration,
				words: source.words,
				regions,
				stage,
				// Until everything is read, hold the newest frame rather than showing nothing.
				frameAt: (time) => {
					let shown = frames[0];
					for (const frame of frames) if (frame.time <= time + 0.02) shown = frame;
					return shown?.image ?? null;
				},
			});

		await media.seek(source.start);
		await capture();
		signal.throwIfAborted();
		publish();

		if (!regions.facecam) {
			const still = document.createElement("canvas");
			still.width = video.videoWidth;
			still.height = video.videoHeight;
			const ctx = still.getContext("2d");
			const facecam = await detectFacecamInFrames(async (position) => {
				await media.seek(source.start + position * source.duration);
				ctx?.drawImage(video, 0, 0);
				return ctx ? still : null;
			}, signal).catch((error) => {
				if (!signal.aborted) console.warn("[TemplatePreview] Could not look for the facecam:", error);
				return null;
			});
			signal.throwIfAborted();
			if (facecam) {
				regions = { ...regions, facecam };
				publish();
			}
			await media.seek(source.start);
		}

		await playThrough(video, source.start + duration, signal, capture);
		signal.throwIfAborted();
		publish();
	} finally {
		media.close();
	}
}

/** Plays muted to `end`, calling `capture` about ten times a second. Reading in order is far cheaper than seeking. */
async function playThrough(
	video: HTMLVideoElement,
	end: number,
	signal: AbortSignal,
	capture: () => Promise<void>,
): Promise<void> {
	await video.play();
	let next = video.currentTime + 1 / FRAMES_PER_SECOND;
	while (!signal.aborted && !video.ended && video.currentTime < end) {
		await new Promise((resolve) => setTimeout(resolve, 1000 / FRAMES_PER_SECOND / 4));
		if (video.currentTime < next) continue;
		next = video.currentTime + 1 / FRAMES_PER_SECOND;
		await capture();
	}
	video.pause();
}
