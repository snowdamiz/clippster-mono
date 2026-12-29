import type { CanvasRenderer } from "../renderer/canvas-renderer";
import type { CaptionElement } from "../types/timeline";
import { CaptionNode } from "../renderer/nodes/caption-node";
import { captionLinesFromWords, replaceCaptions } from "../lib/timeline-captions";
import { createTemplateState } from "./catalog";
import { DESIGN_HEIGHT, DESIGN_WIDTH } from "./draw-kit";
import { drawTemplate } from "./render";
import type { ClipTemplate, ClipTemplateState } from "./types";

/** A drawn stand-in clip, so templates can be previewed before there is a video to show. */
const STAGE = { width: 960, height: 540 };
export const SAMPLE_DURATION = 8;
/** Settled frame for still thumbnails: intros have finished, the big moment has not begun. */
export const SAMPLE_STILL_TIME = 1.6;
const SAMPLE_PEAK = 3;

const FACECAM = { x: 0.02, y: 0.56, width: 0.32, height: 0.42 };
const GAMEPLAY = { x: 0.34, y: 0, width: 0.66, height: 1 };

const SAMPLE_WORDS = "wait he is actually going to make this turn no way he did that".split(" ").map((word, i) => ({
	word,
	start: i * 0.55,
	end: (i + 1) * 0.55,
}));

const SAMPLE_TEXTS: Record<string, string> = {
	title: "He took the last corner flat out",
	joke: "me leaving five minutes late",
	place: "Final lap",
	when: "Last race of the night",
	artist: "Your channel",
	left: "Player",
	right: "The corner",
	date: "JUL 04 1998",
	line2: "Here's how it ended.",
};

function drawSampleClip(ctx: OffscreenCanvasRenderingContext2D, time: number): void {
	const { width, height } = STAGE;
	const sky = ctx.createLinearGradient(0, 0, 0, height * 0.5);
	sky.addColorStop(0, "#2B1B5E");
	sky.addColorStop(1, "#FF8A5C");
	ctx.fillStyle = sky;
	ctx.fillRect(0, 0, width, height);
	const x = width * 0.67;
	const horizon = height * 0.46;
	ctx.fillStyle = "#FFD98A";
	ctx.beginPath();
	ctx.arc(x + 70, horizon - 30, 46, 0, Math.PI * 2);
	ctx.fill();
	ctx.fillStyle = "#3C2A6B";
	for (let i = 0; i < 16; i++) {
		const tall = 40 + ((i * 53) % 90);
		ctx.fillRect(i * 62, horizon - tall, 48, tall);
	}
	ctx.fillStyle = "#2D6A4F";
	ctx.fillRect(0, horizon, width, height - horizon);

	const bend = Math.sin(time * 0.9) * 70;
	const road = (from: number, to: number, spread: number) => {
		const at = (p: number) => ({ y: horizon + p * p * (height - horizon), half: 6 + p * p * spread, x: x + bend * (1 - p) });
		const a = at(from);
		const b = at(to);
		ctx.beginPath();
		ctx.moveTo(a.x - a.half, a.y);
		ctx.lineTo(a.x + a.half, a.y);
		ctx.lineTo(b.x + b.half, b.y);
		ctx.lineTo(b.x - b.half, b.y);
		ctx.fill();
	};
	ctx.fillStyle = "#3A3D4D";
	for (let i = 0; i < 12; i++) road(i / 12, (i + 1) / 12 + 0.005, 330);
	ctx.fillStyle = "#F4F1DE";
	for (let i = 0; i < 7; i++) {
		const p = (i / 7 + time * 0.6) % 1;
		road(p, Math.min(1, p + 0.06), 9);
	}

	ctx.save();
	ctx.translate(x + Math.sin(time * 1.4) * 34, height * 0.8);
	ctx.rotate(Math.cos(time * 1.4) * 0.05);
	ctx.fillStyle = "rgba(0,0,0,.35)";
	ctx.beginPath();
	ctx.ellipse(0, 44, 100, 14, 0, 0, Math.PI * 2);
	ctx.fill();
	const part = (color: string, left: number, top: number, w: number, h: number, r: number) => {
		ctx.fillStyle = color;
		ctx.beginPath();
		ctx.roundRect(left, top, w, h, r);
		ctx.fill();
	};
	part("#111320", -86, 14, 34, 34, 8);
	part("#111320", 52, 14, 34, 34, 8);
	part("#B81D3C", -58, -50, 116, 56, 20);
	part("#1B2140", -46, -42, 92, 34, 12);
	part("#E63950", -90, -14, 180, 48, 16);
	part("#FFD166", -80, 0, 34, 12, 4);
	part("#FFD166", 46, 0, 34, 12, 4);
	ctx.restore();

	// The streamer, in a facecam frame in the corner.
	const cam = {
		x: FACECAM.x * width,
		y: FACECAM.y * height,
		width: FACECAM.width * width,
		height: FACECAM.height * height,
	};
	ctx.save();
	ctx.beginPath();
	ctx.rect(cam.x, cam.y, cam.width, cam.height);
	ctx.clip();
	const wall = ctx.createLinearGradient(cam.x, cam.y, cam.x + cam.width, cam.y + cam.height);
	wall.addColorStop(0, "#3E2C8F");
	wall.addColorStop(1, "#0E7C86");
	ctx.fillStyle = wall;
	ctx.fillRect(cam.x, cam.y, cam.width, cam.height);
	ctx.translate(cam.x + cam.width / 2, cam.y + cam.height / 2 + Math.sin(time * 5) * 3);
	part("#22252F", -88, 74, 176, 90, 44);
	part("#D89B74", -18, 44, 36, 48, 10);
	part("#E9B08A", -44, -44, 88, 104, 42);
	part("#3B2417", -48, -62, 96, 42, 26);
	part("#15171E", -62, -14, 20, 46, 9);
	part("#15171E", 42, -14, 20, 46, 9);
	ctx.strokeStyle = "#15171E";
	ctx.lineWidth = 9;
	ctx.beginPath();
	ctx.arc(0, -8, 54, Math.PI, 0);
	ctx.stroke();
	ctx.fillStyle = "#23150F";
	ctx.beginPath();
	ctx.arc(-18, 0, 5, 0, Math.PI * 2);
	ctx.arc(18, 0, 5, 0, Math.PI * 2);
	ctx.fill();
	ctx.beginPath();
	ctx.ellipse(0, 30, 14, 4 + 9 * Math.abs(Math.sin(time * 6)), 0, 0, Math.PI * 2);
	ctx.fill();
	ctx.restore();
}

const captionsByTemplate = new Map<string, CaptionElement[]>();

function sampleCaptions(template: ClipTemplate): CaptionElement[] {
	let captions = captionsByTemplate.get(template.id);
	if (!captions) {
		const { style, y } = template.captions;
		captions = replaceCaptions({
			tracks: [],
			lines: captionLinesFromWords(SAMPLE_WORDS, style.maxWordsPerLine),
			style,
			transformFor: () => ({ scale: 1, position: { x: 0, y: y - DESIGN_HEIGHT / 2 }, rotate: 0 }),
		}).flatMap((track) => (track.type === "caption" ? track.elements : []));
		captionsByTemplate.set(template.id, captions);
	}
	return captions;
}

let sampleSource: OffscreenCanvas | null = null;

/** Draws a template over the stand-in clip, filling the whole canvas. */
export async function drawTemplateSample(
	ctx: CanvasRenderingContext2D,
	template: ClipTemplate,
	time: number,
): Promise<void> {
	sampleSource ??= new OffscreenCanvas(STAGE.width, STAGE.height);
	const source = sampleSource.getContext("2d");
	if (!source) return;
	const timing = { time, duration: SAMPLE_DURATION, peak: SAMPLE_PEAK };
	drawSampleClip(source, template.sourceTime?.(timing) ?? time);

	const state: ClipTemplateState = {
		...createTemplateState(template.id),
		texts: SAMPLE_TEXTS,
		peak: SAMPLE_PEAK,
		regions: { facecam: FACECAM, gameplay: GAMEPLAY },
	};
	const canvas = { width: DESIGN_WIDTH, height: DESIGN_HEIGHT };
	ctx.setTransform(ctx.canvas.width / DESIGN_WIDTH, 0, 0, ctx.canvas.height / DESIGN_HEIGHT, 0, 0);
	drawTemplate({ ctx, template, state, canvas, time, duration: SAMPLE_DURATION, source: sampleSource, stage: STAGE });
	const caption = sampleCaptions(template).find((el) => time >= el.startTime && time < el.startTime + el.duration);
	if (!caption) return;
	const node = new CaptionNode({ ...caption, canvasCenter: { x: DESIGN_WIDTH / 2, y: DESIGN_HEIGHT / 2 } });
	// Captions only use the drawing surface and its size.
	await node.render({ renderer: { context: ctx, ...canvas } as unknown as CanvasRenderer, time });
}
