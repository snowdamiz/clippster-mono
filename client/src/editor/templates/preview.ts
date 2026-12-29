import type { CanvasRenderer } from "../renderer/canvas-renderer";
import { CaptionNode } from "../renderer/nodes/caption-node";
import { getCaptionElements } from "../lib/timeline-captions";
import type { CaptionElement, CaptionWord } from "../types/timeline";
import { applyTemplateCaptions } from "./captions";
import { createTemplateState } from "./catalog";
import { DESIGN_HEIGHT, DESIGN_WIDTH } from "./draw-kit";
import { drawTemplate, type StageSize } from "./render";
import type { ClipTemplate, ClipTemplateState } from "./types";

/** The start of a clip, ready to draw in a template preview. Replaced, never changed in place. */
export interface PreviewClip {
	title: string;
	/** Seconds the preview runs before it loops. */
	duration: number;
	words: CaptionWord[];
	regions: ClipTemplateState["regions"];
	stage: StageSize;
	/** Null until there is a frame to show. */
	frameAt: (time: number) => CanvasImageSource | null;
}

const CANVAS = { width: DESIGN_WIDTH, height: DESIGN_HEIGHT };
/** Intros have settled by now. */
const SETTLED = 1.6;

/** Previews are short, so the big moment comes early enough to be seen. */
const previewPeak = (clip: PreviewClip) => clip.duration * 0.4;

/** Moment for a still thumbnail: after the intro, before the big moment, with a caption if possible. */
export function previewStillTime(clip: PreviewClip): number {
	const latest = Math.max(0, previewPeak(clip) - 0.1);
	const word = clip.words.find(({ start }) => start >= SETTLED - 0.5 && start < latest - 0.05);
	return Math.min(latest, Math.max(SETTLED, word ? word.start + 0.05 : 0));
}

const captionCache = new WeakMap<CaptionWord[], Map<string, CaptionElement[]>>();

function previewCaptions(template: ClipTemplate, words: CaptionWord[]): CaptionElement[] {
	let byTemplate = captionCache.get(words);
	if (!byTemplate) captionCache.set(words, (byTemplate = new Map()));
	let captions = byTemplate.get(template.id);
	if (!captions) {
		captions = getCaptionElements(applyTemplateCaptions({ tracks: [], words, template, previous: null, canvas: CANVAS }));
		byTemplate.set(template.id, captions);
	}
	return captions;
}

/** The clip's own title, and a hint in every field the user fills in later. */
function previewTexts(template: ClipTemplate, title: string): Record<string, string> {
	const hints = template.texts.filter((text) => !text.optional).map((text) => [text.id, text.placeholder] as const);
	return { ...Object.fromEntries(hints), title };
}

/** Draws a template over a clip, filling the whole canvas. */
export async function drawTemplatePreview(
	ctx: CanvasRenderingContext2D,
	template: ClipTemplate,
	clip: PreviewClip,
	time: number,
): Promise<void> {
	const peak = previewPeak(clip);
	const source = clip.frameAt(template.sourceTime?.({ time, duration: clip.duration, peak }) ?? time);
	if (!source) return;
	ctx.setTransform(ctx.canvas.width / DESIGN_WIDTH, 0, 0, ctx.canvas.height / DESIGN_HEIGHT, 0, 0);
	drawTemplate({
		ctx,
		template,
		state: { ...createTemplateState(template.id), texts: previewTexts(template, clip.title), peak, regions: clip.regions },
		canvas: CANVAS,
		time,
		duration: clip.duration,
		source,
		stage: clip.stage,
	});
	const caption = previewCaptions(template, clip.words).find(
		(element) => time >= element.startTime && time < element.startTime + element.duration,
	);
	if (!caption) return;
	const node = new CaptionNode({ ...caption, canvasCenter: { x: DESIGN_WIDTH / 2, y: DESIGN_HEIGHT / 2 } });
	// Captions only use the drawing surface and its size.
	await node.render({ renderer: { context: ctx, ...CANVAS } as unknown as CanvasRenderer, time });
}
