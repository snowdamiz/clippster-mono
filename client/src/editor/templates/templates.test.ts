import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MediaAsset } from "../types/assets";
import type { CaptionElement, CaptionWord, TimelineTrack } from "../types/timeline";
import { computeSceneInputFingerprint } from "../lib/scene-input-fingerprint";
import { captionLinesFromWords, getCaptionElements, replaceCaptions, restyleCaptions } from "../lib/timeline-captions";
import { canUseFastVideoExport } from "../renderer/export-routing";
import { ClipTemplateNode } from "../renderer/nodes/clip-template-node";
import { VideoNode } from "../renderer/nodes/video-node";
import { buildScene } from "../renderer/scene-builder";
import { facecamRegionFromFaces, loudestMoment, type FaceBox } from "./analyze-clip";
import { applyTemplateCaptions } from "./captions";
import { previewStillTime, type PreviewClip } from "./preview";
import { CLIP_TEMPLATES, clipTitleFromProject, createTemplateState, getClipTemplate, resolvePeak } from "./catalog";
import { FULL_REGION, regionBesideFacecam, regionFor, shotAt } from "./draw-kit";
import { queueTemplate, takeQueuedTemplate } from "./queued-template";
import { getStageSize, measureTemplateBoxes } from "./render";

/** Enough of a 2D context for templates to run: identity transform and predictable text widths. */
class FakeCanvas {
	constructor(
		public width: number,
		public height: number,
	) {}
	getContext() {
		const values: Record<string, unknown> = {
			canvas: this,
			measureText: (text: string) => ({ width: text.length * 40 }),
			getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }),
			createLinearGradient: () => ({ addColorStop: () => {} }),
			createRadialGradient: () => ({ addColorStop: () => {} }),
			createPattern: () => ({}),
			createImageData: (width: number, height: number) => ({ data: new Uint8ClampedArray(width * height * 4) }),
		};
		return new Proxy(values, {
			get: (target, key: string) => target[key] ?? (() => {}),
			set: (target, key: string, value) => {
				target[key] = value;
				return true;
			},
		});
	}
}

beforeEach(() => vi.stubGlobal("OffscreenCanvas", FakeCanvas));
afterEach(() => vi.unstubAllGlobals());

const STAGE = { width: 1920, height: 1080 };
const words: CaptionWord[] = ["one", "two", "three", "four", "five"].map((word, i) => ({
	word,
	start: i * 0.5,
	end: i * 0.5 + 0.4,
}));
const template = (id: string) => getClipTemplate(id)!;

const mainTrack = {
	id: "main",
	name: "Main",
	type: "video",
	isMain: true,
	muted: false,
	hidden: false,
	elements: [
		{
			id: "clip",
			type: "video",
			name: "Clip",
			mediaId: "media",
			startTime: 0,
			duration: 10,
			trimStart: 0,
			trimEnd: 0,
			opacity: 1,
			transform: { scale: 1, position: { x: 0, y: 0 }, rotate: 0 },
		},
	],
} as unknown as TimelineTrack;
const media = [
	{ id: "media", type: "video", file: new File(["x"], "clip.mp4"), width: 1920, height: 1080 },
] as unknown as MediaAsset[];

describe("template catalog", () => {
	it("has unique ids, because saved projects refer to them", () => {
		expect(new Set(CLIP_TEMPLATES.map(({ id }) => id)).size).toBe(CLIP_TEMPLATES.length);
	});

	it.each(CLIP_TEMPLATES.map((item) => [item.id, item] as const))(
		"%s fills its declared boxes at any clip length",
		(id, item) => {
			for (const duration of [0.5, 8, 90]) {
				const drawn = new Set<string>();
				for (let time = 0; time < duration; time += duration / 60) {
					for (const box of measureTemplateBoxes({ state: createTemplateState(id), time, duration, stage: STAGE })) {
						drawn.add(box.id);
						const numbers = box.corners.flatMap(({ x, y }) => [x, y]).concat(box.regionWidth, box.regionHeight);
						expect(numbers.every(Number.isFinite)).toBe(true);
					}
				}
				const declared = item.boxes.map((box) => box.id);
				expect(declared).toEqual(expect.arrayContaining([...drawn]));
				if (duration >= 8) expect([...drawn].sort()).toEqual([...declared].sort());
			}
		},
	);

	it("only leaves live time inside a window, so sound and picture end in sync", () => {
		for (const item of CLIP_TEMPLATES) {
			if (!item.sourceTime) continue;
			for (const duration of [8, 60]) {
				for (const peak of [0, duration / 2, duration]) {
					expect(item.sourceTime({ time: duration, duration, peak })).toBeCloseTo(duration);
					for (let time = 0; time <= duration; time += 0.1) {
						const source = item.sourceTime({ time, duration, peak });
						expect(source).toBeGreaterThanOrEqual(0);
						expect(source).toBeLessThanOrEqual(duration);
					}
				}
			}
		}
	});

	it("keeps words, areas and the big moment when switching, but not box edits", () => {
		const before = {
			...createTemplateState("paperboard"),
			boxes: { cam: { zoom: 2 } },
			texts: { title: "Hello" },
			peak: 4,
			regions: { facecam: { x: 0, y: 0, width: 0.3, height: 0.3 }, gameplay: null },
		};
		const after = createTemplateState("classic-split", before);
		expect(after).toMatchObject({ boxes: {}, texts: { title: "Hello" }, peak: 4, regions: before.regions });
		expect(after.texts).not.toBe(before.texts);
	});

	it("keeps the big moment inside the clip", () => {
		expect(resolvePeak(null, 10)).toBe(6);
		expect(resolvePeak(99, 10)).toBe(10);
	});

	it("repeats shots for as long as the clip runs", () => {
		expect(shotAt(0, [2, 3])).toEqual({ index: 0, elapsed: 0 });
		expect(shotAt(2.5, [2, 3])).toEqual({ index: 1, elapsed: 0.5 });
		expect(shotAt(11, [2, 3])).toEqual({ index: 4, elapsed: 1 });
	});
});

describe("source areas", () => {
	it("shows the space beside the facecam as gameplay until the user picks an area", () => {
		const facecam = { x: 0, y: 0.6, width: 0.3, height: 0.4 };
		const state = { ...createTemplateState("classic-split"), regions: { facecam, gameplay: null } };
		expect(regionFor(state, "gameplay")).toEqual({ x: 0.3, y: 0, width: 0.7, height: 1 });
		expect(regionFor(createTemplateState("classic-split"), "facecam")).toEqual(FULL_REGION);
	});

	it("uses the whole frame when the camera fills most of it", () => {
		expect(regionBesideFacecam({ x: 0.2, y: 0.1, width: 0.6, height: 0.9 })).toEqual(FULL_REGION);
	});

	it("shapes the stage like the source", () => {
		expect(getStageSize({ width: 1280, height: 720 })).toEqual({ width: 1920, height: 1080 });
		expect(getStageSize({ width: 720, height: 1280 })).toEqual({ width: 1080, height: 1920 });
		expect(getStageSize(null)).toEqual({ width: 1920, height: 1080 });
	});
});

describe("clip analysis", () => {
	const face = (frame: number, x: number, y: number): FaceBox => ({ frame, x, y, width: 0.08, height: 0.14 });

	it("picks the face that stays in one place over faces that move", () => {
		const region = facecamRegionFromFaces(
			[face(0, 0.1, 0.7), face(1, 0.105, 0.7), face(2, 0.1, 0.71), face(0, 0.4, 0.3), face(1, 0.6, 0.4), face(2, 0.5, 0.2)],
			3,
			16 / 9,
		)!;
		expect(region.x).toBeLessThan(0.1);
		expect(region.x + region.width).toBeGreaterThan(0.18);
		expect(region.x).toBeGreaterThanOrEqual(0);
		expect(region.y + region.height).toBeLessThanOrEqual(1);
	});

	it("does not trust a face seen once", () => {
		expect(facecamRegionFromFaces([face(0, 0.1, 0.7)], 5, 16 / 9)).toBeNull();
		expect(facecamRegionFromFaces([], 5, 16 / 9)).toBeNull();
	});

	it("finds the sustained loud part, not a single click", () => {
		const peaks = Array.from({ length: 200 }, () => 0.1);
		peaks[40] = 1;
		for (let i = 120; i < 130; i++) peaks[i] = 0.8;
		expect(loudestMoment(peaks, 10)).toBeCloseTo(12, 0);
		expect(loudestMoment([], 10)).toBeNull();
		expect(loudestMoment(new Array(100).fill(0), 10)).toBeNull();
	});
});

describe("template captions", () => {
	const canvas = { width: 1080, height: 1920 };
	const captionsOf = (tracks: TimelineTrack[]): CaptionElement[] => getCaptionElements(tracks);
	const apply = (id: string, tracks: TimelineTrack[], previous: string | null = null) =>
		applyTemplateCaptions({ tracks, words, template: template(id), previous: getClipTemplate(previous), canvas });

	it("makes captions from the transcript in the template's look", () => {
		const captions = captionsOf(apply("classic-split", [mainTrack]));
		expect(captions.map((el) => el.lines[0]!.text)).toEqual(["one two", "three four", "five"]);
		expect(captions[0]).toMatchObject(template("classic-split").captions.style);
	});

	it("regroups the existing words when the template changes", () => {
		const first = apply("classic-split", [mainTrack]);
		const second = captionsOf(apply("whip-switch", first, "classic-split"));
		expect(second.map((el) => el.lines[0]!.text)).toEqual(["one", "two", "three", "four", "five"]);
	});

	it("keeps a look the user changed, and moves only captions left in place", () => {
		const styled = apply("classic-split", [mainTrack]).map((track) =>
			track.type === "caption"
				? {
						...track,
						elements: track.elements.map((el, i) => ({
							...el,
							color: "#123456",
							transform: i === 0 ? { ...el.transform, position: { x: 50, y: 50 } } : el.transform,
						})),
					}
				: track,
		);
		const [moved, untouched] = captionsOf(apply("paperboard", styled, "classic-split"));
		expect(moved).toMatchObject({ color: "#123456", transform: { position: { x: 50, y: 50 } } });
		expect(untouched!.transform.position.y).toBe(template("paperboard").captions.y - 960);
	});

	it("shrinks lines that would run off the canvas", () => {
		const long = [{ word: "w".repeat(60), start: 0, end: 1 }];
		const [caption] = captionsOf(
			applyTemplateCaptions({ tracks: [mainTrack], words: long, template: template("classic-split"), previous: null, canvas }),
		);
		expect(caption!.transform.scale).toBeLessThan(0.5);
	});

	it("does nothing without words", () => {
		const tracks = [mainTrack];
		expect(
			applyTemplateCaptions({ tracks, words: [], template: template("classic-split"), previous: null, canvas }),
		).toBe(tracks);
	});
});

describe("timeline captions", () => {
	it("breaks lines at pauses as well as at the word limit", () => {
		const paused = words.map((word, i) => (i >= 3 ? { ...word, start: word.start + 2, end: word.end + 2 } : word));
		expect(captionLinesFromWords(paused, 2).map((line) => line.text)).toEqual(["one two", "three", "four five"]);
	});

	it("replaces old captions with one track and regroups when restyled", () => {
		const { style } = template("classic-split").captions;
		const lines = captionLinesFromWords(words, 5);
		const once = replaceCaptions({ tracks: [mainTrack], lines, style });
		const twice = replaceCaptions({ tracks: once, lines, style });
		expect(twice.filter((track) => track.type === "caption")).toHaveLength(1);
		const [caption] = getCaptionElements(restyleCaptions(twice, { ...style, maxWordsPerLine: 3 }));
		expect(caption!.lines.map((line) => line.text)).toEqual(["one two three", "four five"]);
	});
});

describe("template rendering", () => {
	const inputs = {
		tracks: [mainTrack],
		mediaAssets: media,
		duration: 10,
		canvasSize: { width: 1080, height: 1920 },
		background: { type: "color" as const, color: "#000000" },
		transitions: [],
	};
	const clipTemplate = createTemplateState("classic-split");

	it("moves the main video into the template and keeps it findable for prewarming", () => {
		const overlay = { ...mainTrack, id: "overlay", isMain: false } as TimelineTrack;
		const root = buildScene({ ...inputs, tracks: [mainTrack, overlay], clipTemplate });
		const [node, onTop] = root.children.slice(-2);
		expect(node).toBeInstanceOf(ClipTemplateNode);
		expect(node!.children[0]).toBeInstanceOf(VideoNode);
		expect(onTop).toBeInstanceOf(VideoNode);
	});

	it("ignores a template this version does not know", () => {
		const root = buildScene({ ...inputs, clipTemplate: createTemplateState("from-the-future") });
		expect(root.children.some((node) => node instanceof ClipTemplateNode)).toBe(false);
	});

	it("rebuilds the preview when the template is edited", () => {
		const edited = { ...clipTemplate, boxes: { cam: { zoom: 2 } } };
		expect(computeSceneInputFingerprint({ ...inputs, clipTemplate })).not.toBe(
			computeSceneInputFingerprint({ ...inputs, clipTemplate: edited }),
		);
	});

	it("never exports through the path that skips the compositor", () => {
		const routing = { tracks: [mainTrack], sceneTransitions: [], canvasSourceFraming: null, background: inputs.background };
		expect(canUseFastVideoExport(routing)).toBe(true);
		expect(canUseFastVideoExport({ ...routing, clipTemplate })).toBe(false);
	});
});

describe("template previews", () => {
	const clip = (starts: number[]): PreviewClip => ({
		title: "Clip",
		duration: 8,
		words: starts.map((start) => ({ word: "hi", start, end: start + 0.3 })),
		regions: { facecam: null, gameplay: null },
		stage: STAGE,
		frameAt: () => null,
	});

	it("pauses thumbnails on a caption, after the intro and before the big moment", () => {
		expect(previewStillTime(clip([0.2, 2.2, 2.6]))).toBeCloseTo(2.25);
		expect(previewStillTime(clip([]))).toBeCloseTo(1.6);
		expect(previewStillTime({ ...clip([0]), duration: 1 })).toBeLessThan(0.4);
	});

	it("takes the project suffixes out of the headline", () => {
		expect(clipTitleFromProject("Big win (Raw) - Video Project")).toBe("Big win");
		expect(clipTitleFromProject("Big win - Video Project")).toBe("Big win");
	});
});

describe("queued template", () => {
	it("is handed over once", () => {
		queueTemplate("project", "paperboard");
		expect(takeQueuedTemplate("project")).toBe("paperboard");
		expect(takeQueuedTemplate("project")).toBeNull();
		expect(takeQueuedTemplate("plain")).toBeNull();
	});
});
