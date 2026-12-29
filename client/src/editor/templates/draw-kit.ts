import type {
	ClipTemplateState,
	TemplateBoxId,
	TemplateContext,
	TemplateFrame,
	TemplatePoint,
	TemplateRegion,
	TemplateSourceId,
} from "./types";

/** Templates are drawn on this canvas and scaled to the project's canvas afterwards. */
export const DESIGN_WIDTH = 1080;
export const DESIGN_HEIGHT = 1920;

export const FULL_REGION: TemplateRegion = { x: 0, y: 0, width: 1, height: 1 };

export const DEFAULT_BOX_SOURCE: Record<TemplateBoxId, TemplateSourceId> = {
	cam: "facecam",
	game: "gameplay",
	main: "full",
};

export const FONTS = {
	anton: (size: number) => `400 ${size}px "Anton"`,
	bold: (size: number, weight = 900) => `${weight} ${size}px "Montserrat"`,
	block: (size: number) => `400 ${size}px "Archivo Black"`,
	text: (size: number, weight = 700) => `${weight} ${size}px "Inter"`,
	marker: (size: number) => `400 ${size}px "Permanent Marker"`,
	pixel: (size: number) => `400 ${size}px "Press Start 2P"`,
	serif: (size: number) => `italic 900 ${size}px "Playfair Display"`,
	terminal: (size: number) => `400 ${size}px "VT323"`,
};

// ── Timing ────────────────────────────────────────────────────────────────────

export const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));
export const easeOut = (value: number) => 1 - (1 - clamp(value)) ** 3;
export const easeInOut = (value: number) => {
	const x = clamp(value);
	return x * x * (3 - 2 * x);
};
export const easeBack = (value: number) => {
	const x = clamp(value) - 1;
	return 1 + 2.9 * x ** 3 + 1.9 * x ** 2;
};
/** 1 at `at`, falling to 0 over `length` seconds. 0 before it. */
export const punch = (time: number, at: number, length = 0.4) =>
	time < at ? 0 : 1 - easeOut((time - at) / length);
/** Repeatable 0..1 noise. Export and preview must draw the same frame, so never Math.random. */
export const noise = (seed: number) => {
	const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
	return x - Math.floor(x);
};

/**
 * Start of an effect that takes over the picture for `length` seconds, moved earlier when
 * needed so the clip still ends live. Infinity, meaning never, when the clip is too short.
 */
export const windowStart = (at: number, length: number, duration: number) => {
	const latest = duration - length - 0.25;
	return latest <= 0.25 ? Infinity : clamp(at, 0, latest);
};

/** Shot number and seconds into it, for templates that alternate shots over any clip length. */
export function shotAt(time: number, lengths: readonly number[]): { index: number; elapsed: number } {
	const cycle = lengths.reduce((sum, length) => sum + length, 0);
	const loops = Math.floor(Math.max(0, time) / cycle);
	let elapsed = Math.max(0, time) - loops * cycle;
	for (let i = 0; i < lengths.length; i++) {
		if (elapsed < lengths[i]!) return { index: loops * lengths.length + i, elapsed };
		elapsed -= lengths[i]!;
	}
	return { index: (loops + 1) * lengths.length, elapsed: 0 };
}

// ── Video boxes ───────────────────────────────────────────────────────────────

export interface BoxOptions {
	zoom?: number;
	radius?: number;
	filter?: string;
}

const area = ({ width, height }: TemplateRegion) => width * height;

/** The largest part of the frame without the facecam in it, or all of it when little is left. */
export function regionBesideFacecam(facecam: TemplateRegion): TemplateRegion {
	const right = facecam.x + facecam.width;
	const bottom = facecam.y + facecam.height;
	const best = [
		{ x: right, y: 0, width: 1 - right, height: 1 },
		{ x: 0, y: 0, width: facecam.x, height: 1 },
		{ x: 0, y: 0, width: 1, height: facecam.y },
		{ x: 0, y: bottom, width: 1, height: 1 - bottom },
	].reduce((a, b) => (area(b) > area(a) ? b : a));
	return area(best) >= 0.5 ? best : FULL_REGION;
}

/** Where a source is, with a sensible answer for areas nobody has set. */
export function regionFor(state: ClipTemplateState, source: TemplateSourceId): TemplateRegion {
	const { facecam, gameplay } = state.regions;
	if (source === "facecam") return facecam ?? FULL_REGION;
	if (source === "gameplay") return gameplay ?? (facecam ? regionBesideFacecam(facecam) : FULL_REGION);
	return FULL_REGION;
}

/** Cover-fit one of the user's video sources into a box. All template video goes through here. */
export function drawBox(
	ctx: TemplateContext,
	frame: TemplateFrame,
	id: TemplateBoxId,
	x: number,
	y: number,
	width: number,
	height: number,
	{ zoom = 1, radius = 0, filter }: BoxOptions = {},
): void {
	const box = frame.state.boxes[id] ?? {};
	const region = regionFor(frame.state, box.source ?? DEFAULT_BOX_SOURCE[id]);
	const left = region.x * frame.sourceWidth;
	const top = region.y * frame.sourceHeight;
	const regionWidth = Math.max(1, region.width * frame.sourceWidth);
	const regionHeight = Math.max(1, region.height * frame.sourceHeight);

	const scale =
		Math.max(width / regionWidth, height / regionHeight) * Math.max(1, zoom * (box.zoom ?? 1));
	const cropWidth = width / scale;
	const cropHeight = height / scale;
	const cropX = clamp(
		regionWidth * (0.5 + (box.panX ?? 0)) - cropWidth / 2,
		0,
		regionWidth - cropWidth,
	);
	const cropY = clamp(
		regionHeight * (0.5 + (box.panY ?? 0)) - cropHeight / 2,
		0,
		regionHeight - cropHeight,
	);

	ctx.save();
	if (radius > 0) {
		ctx.beginPath();
		ctx.roundRect(x, y, width, height, radius);
		ctx.clip();
	}
	if (filter) ctx.filter = filter;
	ctx.drawImage(frame.source, left + cropX, top + cropY, cropWidth, cropHeight, x, y, width, height);
	ctx.restore();

	if (frame.onBox) {
		const m = ctx.getTransform();
		const point = (px: number, py: number): TemplatePoint => ({
			x: m.a * px + m.c * py + m.e,
			y: m.b * px + m.d * py + m.f,
		});
		frame.onBox({
			id,
			corners: [
				point(x, y),
				point(x + width, y),
				point(x + width, y + height),
				point(x, y + height),
			],
			regionWidth: regionWidth * scale,
			regionHeight: regionHeight * scale,
			maxPanX: (1 - cropWidth / regionWidth) / 2,
			maxPanY: (1 - cropHeight / regionHeight) / 2,
		});
	}
}

const scratchCanvases = new Map<string, OffscreenCanvas>();

/** Reused off-screen surface. Contents are only valid until the next call with the same name. */
export function scratch(name: string, width: number, height: number): OffscreenCanvasRenderingContext2D {
	let canvas = scratchCanvases.get(name);
	if (!canvas || canvas.width !== width || canvas.height !== height) {
		canvas = new OffscreenCanvas(width, height);
		scratchCanvases.set(name, canvas);
	}
	const ctx = canvas.getContext("2d");
	if (!ctx) throw new Error("Could not create a template drawing surface");
	ctx.setTransform(1, 0, 0, 1, 0, 0);
	ctx.globalAlpha = 1;
	ctx.globalCompositeOperation = "source-over";
	ctx.filter = "none";
	ctx.clearRect(0, 0, width, height);
	return ctx;
}

/** Blurred full-screen fill. Blurs a tiny copy, which costs far less than a full-size blur. */
export function drawBlurredFill(ctx: TemplateContext, frame: TemplateFrame, brightness = 0.55): void {
	const small = scratch("blur", 108, 192);
	small.filter = `blur(5px) brightness(${brightness}) saturate(1.3)`;
	const scale = Math.max(108 / frame.sourceWidth, 192 / frame.sourceHeight) * 1.15;
	const width = frame.sourceWidth * scale;
	const height = frame.sourceHeight * scale;
	small.drawImage(frame.source, (108 - width) / 2, (192 - height) / 2, width, height);
	ctx.save();
	ctx.imageSmoothingQuality = "high";
	ctx.drawImage(small.canvas, 0, 0, DESIGN_WIDTH, DESIGN_HEIGHT);
	ctx.restore();
}

// ── Shapes and type ───────────────────────────────────────────────────────────

export function fill(ctx: TemplateContext, style: string | CanvasGradient | CanvasPattern): void {
	ctx.fillStyle = style;
	ctx.fillRect(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT);
}

export function panel(
	ctx: TemplateContext,
	x: number,
	y: number,
	width: number,
	height: number,
	radius: number,
	{ color, stroke, lineWidth = 1 }: { color?: string; stroke?: string; lineWidth?: number },
): void {
	ctx.beginPath();
	ctx.roundRect(x, y, width, height, radius);
	if (color) {
		ctx.fillStyle = color;
		ctx.fill();
	}
	if (stroke) {
		ctx.strokeStyle = stroke;
		ctx.lineWidth = lineWidth;
		ctx.stroke();
	}
}

export interface LabelOptions {
	align?: CanvasTextAlign;
	stroke?: string;
	lineWidth?: number;
	scale?: number;
	rotate?: number;
	alpha?: number;
	/** Shrinks the text to fit this width. */
	maxWidth?: number;
	shadow?: string;
}

export function label(
	ctx: TemplateContext,
	text: string,
	x: number,
	y: number,
	font: string,
	color: string,
	{ align = "center", stroke, lineWidth = 0, scale = 1, rotate = 0, alpha = 1, maxWidth, shadow }: LabelOptions = {},
): void {
	if (!text || alpha <= 0 || scale <= 0) return;
	ctx.save();
	ctx.translate(x, y);
	ctx.rotate(rotate);
	ctx.font = font;
	let size = scale;
	if (maxWidth) {
		const width = ctx.measureText(text).width;
		if (width > maxWidth) size *= maxWidth / width;
	}
	ctx.scale(size, size);
	ctx.globalAlpha *= clamp(alpha);
	ctx.textAlign = align;
	ctx.textBaseline = "alphabetic";
	ctx.lineJoin = "round";
	if (shadow) {
		ctx.shadowColor = shadow;
		ctx.shadowBlur = 18;
		ctx.shadowOffsetY = 4;
	}
	if (stroke && lineWidth > 0) {
		ctx.strokeStyle = stroke;
		ctx.lineWidth = lineWidth;
		ctx.strokeText(text, 0, 0);
	}
	ctx.fillStyle = color;
	ctx.fillText(text, 0, 0);
	ctx.restore();
}

/** Word-wrap, with the last allowed line shortened when the text does not fit. */
export function wrapText(ctx: TemplateContext, text: string, font: string, maxWidth: number, maxLines = 3): string[] {
	ctx.font = font;
	const lines: string[] = [];
	let line = "";
	for (const word of text.trim().split(/\s+/).filter(Boolean)) {
		const next = line ? `${line} ${word}` : word;
		if (line && ctx.measureText(next).width > maxWidth) {
			lines.push(line);
			line = word;
		} else {
			line = next;
		}
	}
	if (line) lines.push(line);
	if (lines.length <= maxLines) return lines;
	const kept = lines.slice(0, maxLines);
	let last = kept[maxLines - 1]!;
	while (last && ctx.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1).trimEnd();
	kept[maxLines - 1] = `${last}…`;
	return kept;
}

/** Hand-drawn line, revealed from its start as `progress` goes 0 to 1. */
export function penLine(
	ctx: TemplateContext,
	points: TemplatePoint[],
	color: string,
	lineWidth: number,
	progress = 1,
): void {
	const count = Math.floor(points.length * clamp(progress));
	if (count < 2) return;
	ctx.save();
	ctx.strokeStyle = color;
	ctx.lineWidth = lineWidth;
	ctx.lineCap = "round";
	ctx.lineJoin = "round";
	ctx.beginPath();
	points.slice(0, count).forEach((point) => ctx.lineTo(point.x, point.y));
	ctx.stroke();
	ctx.restore();
}

export function penRing(center: TemplatePoint, radiusX: number, radiusY: number): TemplatePoint[] {
	return Array.from({ length: 60 }, (_, i) => {
		const angle = (i / 59) * 6.7 - 1.2;
		return {
			x: center.x + Math.cos(angle) * radiusX * (1 + i * 0.0016),
			y: center.y + Math.sin(angle) * radiusY * (1 + Math.sin(i) * 0.012),
		};
	});
}

export const typed = (text: string, time: number, charactersPerSecond = 24) =>
	text.slice(0, Math.max(0, Math.floor(time * charactersPerSecond)));

// ── Finishing ─────────────────────────────────────────────────────────────────

export function flash(ctx: TemplateContext, time: number, at: number, color = "#fff", length = 0.18): void {
	if (time < at || time >= at + length) return;
	ctx.save();
	ctx.globalAlpha = 1 - (time - at) / length;
	fill(ctx, color);
	ctx.restore();
}

export function shake(ctx: TemplateContext, time: number, at: number, amount: number): void {
	const strength = punch(time, at, 0.5) * amount;
	if (strength <= 0) return;
	const step = Math.floor(time * 30);
	ctx.translate((noise(step) - 0.5) * strength, (noise(step + 5) - 0.5) * strength);
}

export function vignette(ctx: TemplateContext, strength: number): void {
	const x = DESIGN_WIDTH / 2;
	const y = DESIGN_HEIGHT / 2;
	const gradient = ctx.createRadialGradient(x, y, 420, x, y, 1200);
	gradient.addColorStop(0, "rgba(0,0,0,0)");
	gradient.addColorStop(1, `rgba(0,0,0,${clamp(strength)})`);
	fill(ctx, gradient);
}

let grainTile: OffscreenCanvas | null = null;

export function grain(
	ctx: TemplateContext,
	time: number,
	alpha: number,
	blend: GlobalCompositeOperation = "overlay",
): void {
	if (!grainTile) {
		grainTile = new OffscreenCanvas(256, 256);
		const tile = grainTile.getContext("2d")!;
		const pixels = tile.createImageData(256, 256);
		for (let i = 0; i < pixels.data.length; i += 4) {
			pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = noise(i) * 255;
			pixels.data[i + 3] = 255;
		}
		tile.putImageData(pixels, 0, 0);
	}
	const pattern = ctx.createPattern(grainTile, "repeat");
	if (!pattern) return;
	const step = Math.floor(time * 12);
	ctx.save();
	ctx.globalAlpha = alpha;
	ctx.globalCompositeOperation = blend;
	ctx.translate(-noise(step) * 256, -noise(step + 9) * 256);
	ctx.scale(1.7, 1.7);
	fill(ctx, pattern);
	ctx.restore();
}

export const templateText = (frame: TemplateFrame, id: string) => (frame.state.texts[id] ?? "").trim();
