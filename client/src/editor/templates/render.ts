import { DESIGN_HEIGHT, DESIGN_WIDTH } from "./draw-kit";
import { getClipTemplate, resolvePeak } from "./catalog";
import type { ClipTemplate, ClipTemplateState, DrawnTemplateBox, TemplateContext, TemplatePoint } from "./types";

/** Longest side of the surface the source video is drawn on before it goes into boxes. */
const STAGE_LONG_SIDE = 1920;

export interface StageSize {
	width: number;
	height: number;
}

/** Same shape as the source, so a crop never includes letterbox bars. */
export function getStageSize(source?: { width?: number; height?: number } | null): StageSize {
	const width = source?.width || 1920;
	const height = source?.height || 1080;
	const scale = STAGE_LONG_SIDE / Math.max(width, height);
	return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/** Centres the 9:16 design on the project canvas. Exact when the canvas is 9:16. */
export function getDesignPlacement(canvas: { width: number; height: number }) {
	const scale = Math.min(canvas.width / DESIGN_WIDTH, canvas.height / DESIGN_HEIGHT);
	return {
		scale,
		x: (canvas.width - DESIGN_WIDTH * scale) / 2,
		y: (canvas.height - DESIGN_HEIGHT * scale) / 2,
	};
}

export function designToCanvas(point: TemplatePoint, canvas: { width: number; height: number }): TemplatePoint {
	const { scale, x, y } = getDesignPlacement(canvas);
	return { x: x + point.x * scale, y: y + point.y * scale };
}

export function canvasToDesign(point: TemplatePoint, canvas: { width: number; height: number }): TemplatePoint {
	const { scale, x, y } = getDesignPlacement(canvas);
	return { x: (point.x - x) / scale, y: (point.y - y) / scale };
}

export function getTemplateSourceTime(
	template: ClipTemplate,
	state: ClipTemplateState,
	time: number,
	duration: number,
): number {
	const peak = resolvePeak(state.peak, duration);
	return template.sourceTime?.({ time, duration, peak }) ?? time;
}

/** Draws the finished frame. `ctx` must be scaled so the project canvas size is its unit. */
export function drawTemplate({
	ctx,
	template,
	state,
	canvas,
	time,
	duration,
	source,
	stage,
	onBox,
}: {
	ctx: TemplateContext;
	template: ClipTemplate;
	state: ClipTemplateState;
	canvas: { width: number; height: number };
	time: number;
	duration: number;
	source: CanvasImageSource;
	/** Coordinate size of `source`. */
	stage: StageSize;
	onBox?: (box: DrawnTemplateBox) => void;
}): void {
	const placement = getDesignPlacement(canvas);
	ctx.save();
	ctx.translate(placement.x, placement.y);
	ctx.scale(placement.scale, placement.scale);
	ctx.beginPath();
	ctx.rect(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT);
	ctx.clip();
	const safeDuration = Math.max(duration, 1 / 30);
	template.draw(ctx, {
		time,
		duration: safeDuration,
		peak: resolvePeak(state.peak, safeDuration),
		source,
		sourceWidth: stage.width,
		sourceHeight: stage.height,
		state,
		onBox,
	});
	ctx.restore();
}

let measuring: { ctx: OffscreenCanvasRenderingContext2D; source: OffscreenCanvas } | null = null;

/**
 * Where each box sits at a given time, bottom to top, in design coordinates. Runs the
 * real drawing code against a 1x1 canvas, so the outlines cannot drift from the picture.
 */
export function measureTemplateBoxes({
	state,
	time,
	duration,
	stage,
}: {
	state: ClipTemplateState;
	time: number;
	duration: number;
	stage: StageSize;
}): DrawnTemplateBox[] {
	const template = getClipTemplate(state.id);
	if (!template) return [];
	if (!measuring) {
		const source = new OffscreenCanvas(1, 1);
		source.getContext("2d");
		measuring = { ctx: new OffscreenCanvas(1, 1).getContext("2d")!, source };
	}
	const { ctx, source } = measuring;
	ctx.setTransform(1, 0, 0, 1, 0, 0);
	const boxes: DrawnTemplateBox[] = [];
	drawTemplate({
		ctx,
		template,
		state,
		canvas: { width: DESIGN_WIDTH, height: DESIGN_HEIGHT },
		time,
		duration,
		source,
		stage,
		onBox: (box) => boxes.push(box),
	});
	return boxes;
}

const fontLoads = new Map<string, Promise<void>>();
const FONT_TIMEOUT_MS = 4000;

/** Canvas text does not wait for web fonts. Falls through after a timeout when offline. */
export function loadTemplateFonts(template: ClipTemplate): Promise<void> {
	const existing = fontLoads.get(template.id);
	if (existing) return existing;
	if (typeof document === "undefined" || !document.fonts?.load) return Promise.resolve();
	const loaded = Promise.race([
		Promise.allSettled(template.fonts.map((font) => document.fonts.load(font))),
		new Promise((resolve) => setTimeout(resolve, FONT_TIMEOUT_MS)),
	]).then(() => undefined);
	fontLoads.set(template.id, loaded);
	return loaded;
}
