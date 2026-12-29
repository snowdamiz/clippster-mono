import type { EditorCore } from "../core";
import type { VideoElement } from "../types/timeline";
import { isMainTrack } from "../lib/timeline";
import { CanvasRenderer } from "../renderer/canvas-renderer";
import { buildScene, getMainStageSize } from "../renderer/scene-builder";
import { facecamRegionFromFaces, loudestMoment, type FaceBox } from "./analyze-clip";
import type { TemplateRegion } from "./types";

const SAMPLE_FRAMES = 5;
const PEAKS_PER_SECOND = 10;
/** Small faces vanish when a whole frame is shrunk to the detector's input, so also look at halves. */
const DETECTION_TILES: TemplateRegion[] = [
	{ x: 0, y: 0, width: 1, height: 1 },
	{ x: 0, y: 0, width: 0.5, height: 0.5 },
	{ x: 0.5, y: 0, width: 0.5, height: 0.5 },
	{ x: 0, y: 0.5, width: 0.5, height: 0.5 },
	{ x: 0.5, y: 0.5, width: 0.5, height: 0.5 },
	{ x: 0, y: 0.25, width: 0.5, height: 0.5 },
	{ x: 0.5, y: 0.25, width: 0.5, height: 0.5 },
];

/** The main video at a timeline second, before any template. Null when there is no clip there. */
export async function captureSourceFrame(editor: EditorCore, time: number): Promise<OffscreenCanvas | null> {
	const project = editor.project.getActiveOrNull();
	const tracks = editor.timeline.getTracks().filter((track) => isMainTrack(track));
	const shown = tracks
		.flatMap((track) => track.elements)
		.find((element) => time >= element.startTime && time < element.startTime + element.duration);
	if (!project || !shown || !("mediaId" in shown)) return null;
	const asset = await editor.media.ensureAssetHydrated(shown.mediaId);
	if (!asset?.file.size) return null;

	const mediaAssets = editor.media.getAssets();
	const stage = getMainStageSize(tracks, mediaAssets);
	const target = new OffscreenCanvas(stage.width, stage.height);
	const renderer = new CanvasRenderer({ ...stage, fps: project.settings.fps });
	await renderer.renderToCanvas({
		node: buildScene({
			tracks,
			mediaAssets,
			duration: editor.timeline.getTotalDuration(),
			canvasSize: stage,
			background: { type: "color", color: "#000000" },
		}),
		time,
		targetCanvas: target,
	});
	return target;
}

type Frame = CanvasImageSource & { width: number; height: number };

/**
 * Find the facecam with the face model that ships with the app. Runs locally.
 * `frameAt` gets a position in the clip from 0 to 1, and returns null to skip it.
 */
export async function detectFacecamInFrames(
	frameAt: (position: number) => Promise<Frame | null>,
	signal: AbortSignal,
): Promise<TemplateRegion | null> {
	const { createLocalFaceDetector } = await import("@/services/auto-framing/detector");
	const detector = await createLocalFaceDetector();
	try {
		const tile = document.createElement("canvas");
		const ctx = tile.getContext("2d", { willReadFrequently: true });
		if (!ctx) return null;
		const faces: FaceBox[] = [];
		let frames = 0;
		let aspect = 16 / 9;
		for (let frame = 0; frame < SAMPLE_FRAMES; frame++) {
			if (signal.aborted) break;
			const source = await frameAt((frame + 0.5) / SAMPLE_FRAMES);
			if (!source) continue;
			frames++;
			aspect = source.width / source.height;
			for (const area of DETECTION_TILES) {
				tile.width = Math.round(source.width * area.width);
				tile.height = Math.round(source.height * area.height);
				ctx.drawImage(
					source,
					area.x * source.width,
					area.y * source.height,
					tile.width,
					tile.height,
					0,
					0,
					tile.width,
					tile.height,
				);
				for (const { boundingBox: box } of detector.detect(tile).detections) {
					if (!box) continue;
					faces.push({
						frame,
						x: area.x + (box.originX / tile.width) * area.width,
						y: area.y + (box.originY / tile.height) * area.height,
						width: (box.width / tile.width) * area.width,
						height: (box.height / tile.height) * area.height,
					});
				}
			}
		}
		return signal.aborted ? null : facecamRegionFromFaces(faces, frames, aspect);
	} finally {
		detector.close();
	}
}

export function detectFacecam(editor: EditorCore, signal: AbortSignal): Promise<TemplateRegion | null> {
	const duration = editor.timeline.getTotalDuration();
	return detectFacecamInFrames(
		// Playback owns the decoder; leave it alone rather than make it stutter.
		async (position) => (editor.playback.getIsPlaying() ? null : captureSourceFrame(editor, position * duration)),
		signal,
	);
}

/** Timeline second of the loudest reaction, read from the first clip on the main track. */
export async function detectBigMoment(editor: EditorCore, signal: AbortSignal): Promise<number | null> {
	const clip = editor.timeline
		.getTracks()
		.find((track) => isMainTrack(track))
		?.elements.filter((element): element is VideoElement => element.type === "video")
		.sort((a, b) => a.startTime - b.startTime)[0];
	const path = editor.media.getAssets().find((asset) => asset.id === clip?.mediaId)?.filePath;
	if (!clip || !path) return null;
	const { peaks } = await import("../multicam/analysis");
	const speed = clip.speed ?? 1;
	const values = await peaks(path, clip.trimStart, clip.duration * speed, PEAKS_PER_SECOND, signal);
	const moment = loudestMoment(values, PEAKS_PER_SECOND);
	return moment === null ? null : clip.startTime + moment / speed;
}
