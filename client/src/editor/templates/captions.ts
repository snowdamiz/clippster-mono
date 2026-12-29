import type { CaptionElement, CaptionLine, CaptionWord, TimelineTrack } from "../types/timeline";
import {
	captionLinesFromWords,
	captionUsesStyle,
	getCaptionElements,
	replaceCaptions,
	type CaptionStyle,
} from "../lib/timeline-captions";
import { DESIGN_HEIGHT } from "./draw-kit";
import { getDesignPlacement } from "./render";
import type { ClipTemplate } from "./types";

const MAX_LINE_WIDTH = 980;

/** Shrink a line that would run off the sides. Long words are common at caption sizes. */
function fitScale(line: CaptionLine, style: CaptionStyle): number {
	const ctx = new OffscreenCanvas(1, 1).getContext("2d");
	if (!ctx) return 1;
	ctx.font = `${style.fontStyle === "italic" ? "italic " : ""}${style.fontWeight} ${style.fontSize}px "${style.fontFamily}", sans-serif`;
	const text = style.textCase === "uppercase" ? line.text.toUpperCase() : line.text;
	const pop = style.highlightStyle === "karaoke-scale" ? 1.15 : 1;
	const width = pop * ctx.measureText(text).width + style.letterSpacing * text.length + (style.stroke?.width ?? 0) * 2;
	return width > MAX_LINE_WIDTH ? MAX_LINE_WIDTH / width : 1;
}

function captionPosition(template: ClipTemplate, canvas: { width: number; height: number }) {
	const { scale } = getDesignPlacement(canvas);
	return { x: 0, y: Math.round((template.captions.y - DESIGN_HEIGHT / 2) * scale) };
}

const samePosition = (a: { x: number; y: number }, b: { x: number; y: number }) =>
	Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1;

/**
 * Captions for a template: made from the transcript when the clip has none, otherwise
 * the existing words in the new look. Captions the user restyled or moved after picking
 * the previous template keep their look or place.
 */
export function applyTemplateCaptions({
	tracks,
	words,
	template,
	previous,
	canvas,
}: {
	tracks: TimelineTrack[];
	words: CaptionWord[];
	template: ClipTemplate;
	previous: ClipTemplate | null;
	canvas: { width: number; height: number };
}): TimelineTrack[] {
	const existing = getCaptionElements(tracks);
	const position = captionPosition(template, canvas);

	if (previous && existing.some((element) => !captionUsesStyle(element, previous.captions.style))) {
		const before = captionPosition(previous, canvas);
		return tracks.map((track) => {
			if (track.type !== "caption") return track;
			const elements = track.elements.map((element): CaptionElement =>
				samePosition(element.transform.position, before)
					? { ...element, transform: { ...element.transform, position: { ...position } } }
					: element,
			);
			return { ...track, elements };
		});
	}

	const { style } = template.captions;
	const spoken =
		existing.length > 0
			? existing.flatMap((element) => element.lines.flatMap((line) => line.words)).sort((a, b) => a.start - b.start)
			: words;
	if (spoken.length === 0) return tracks;
	const { scale } = getDesignPlacement(canvas);
	return replaceCaptions({
		tracks,
		lines: captionLinesFromWords(spoken, style.maxWordsPerLine),
		style,
		transformFor: (line) => ({ scale: scale * fitScale(line, style), position: { ...position }, rotate: 0 }),
	});
}
