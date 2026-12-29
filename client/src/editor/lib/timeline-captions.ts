import type { CaptionElement, CaptionLine, CaptionTrack, CaptionWord, TimelineTrack } from "../types/timeline";
import type { CaptionPreset } from "../constants/caption-constants";
import { generateUUID } from "../utils/id";
import { captionLineFromWords } from "./caption-line-split";
import { buildCaptionElement } from "./timeline/element-utils";
import { buildEmptyTrack, getDefaultInsertIndexForTrack } from "./timeline/track-utils";

/** The look of a caption, without its words, timing or position. */
export type CaptionStyle = Pick<
	CaptionElement,
	| "presetId"
	| "highlightStyle"
	| "highlightColor"
	| "color"
	| "backgroundColor"
	| "fontSize"
	| "fontFamily"
	| "fontWeight"
	| "fontStyle"
	| "letterSpacing"
	| "lineHeight"
	| "stroke"
	| "shadow"
	| "glow"
	| "gradient"
	| "maxWordsPerLine"
> &
	Partial<Pick<CaptionElement, "textCase">>;

const SILENCE_GAP_THRESHOLD = 0.6;

export function captionStyleFromPreset(preset: CaptionPreset): CaptionStyle {
	return {
		presetId: preset.id,
		highlightStyle: preset.highlightStyle,
		highlightColor: preset.highlightColor,
		color: preset.color,
		backgroundColor: preset.backgroundColor,
		fontSize: preset.fontSize,
		fontFamily: preset.fontFamily,
		fontWeight: preset.fontWeight,
		fontStyle: preset.fontStyle,
		letterSpacing: preset.letterSpacing,
		lineHeight: preset.lineHeight,
		stroke: preset.stroke,
		shadow: preset.shadow,
		glow: preset.glow,
		gradient: preset.gradient,
		maxWordsPerLine: preset.maxWordsPerLine,
	};
}

export function groupWordsIntoLines(words: CaptionWord[], maxPerLine: number): CaptionLine[] {
	const lines: CaptionLine[] = [];
	const size = Math.max(1, maxPerLine);
	for (let i = 0; i < words.length; i += size) {
		lines.push(captionLineFromWords(words.slice(i, i + size)));
	}
	return lines;
}

/** Lines of at most `maxPerLine` words that never run across a pause in speech. */
export function captionLinesFromWords(words: CaptionWord[], maxPerLine: number): CaptionLine[] {
	const phrases: CaptionWord[][] = [];
	words.forEach((word, i) => {
		const previous = words[i - 1];
		if (!previous || word.start - previous.end > SILENCE_GAP_THRESHOLD) phrases.push([]);
		phrases[phrases.length - 1]!.push(word);
	});
	return phrases.flatMap((phrase) => groupWordsIntoLines(phrase, maxPerLine));
}

export function getCaptionElements(tracks: TimelineTrack[]): CaptionElement[] {
	return tracks.flatMap((track) => (track.type === "caption" ? track.elements : []));
}

export function removeCaptionTracks(tracks: TimelineTrack[]): TimelineTrack[] {
	return tracks.filter((track) => track.type !== "caption");
}

/**
 * Replace every caption with one element per line, all on a single track. Separate
 * lanes would otherwise open whenever word timings slightly overlap.
 */
export function replaceCaptions({
	tracks,
	lines,
	style,
	transformFor,
}: {
	tracks: TimelineTrack[];
	lines: CaptionLine[];
	style: CaptionStyle;
	transformFor?: (line: CaptionLine) => CaptionElement["transform"];
}): TimelineTrack[] {
	const next = removeCaptionTracks(tracks);
	if (lines.length === 0) return next;

	const track = buildEmptyTrack({ id: generateUUID(), type: "caption" }) as CaptionTrack;
	track.elements = lines.map((line) => ({
		...buildCaptionElement({
			lines: [line],
			startTime: line.startTime,
			duration: Math.max(0.05, line.endTime - line.startTime),
			raw: { ...style, transform: transformFor?.(line) },
		}),
		id: generateUUID(),
	}));
	next.splice(getDefaultInsertIndexForTrack({ tracks: next, trackType: "caption" }), 0, track);
	return next;
}

/** Give existing captions a new look, regrouping their words when the line length changes. */
export function restyleCaptions(tracks: TimelineTrack[], style: CaptionStyle): TimelineTrack[] {
	return tracks.map((track) => {
		if (track.type !== "caption") return track;
		return {
			...track,
			elements: track.elements.map((element) => {
				const words = element.lines.flatMap((line) => line.words);
				const regroup = element.maxWordsPerLine !== style.maxWordsPerLine && words.length > 0;
				return {
					...element,
					...style,
					lines: regroup ? groupWordsIntoLines(words, style.maxWordsPerLine) : element.lines,
				};
			}),
		};
	});
}

export function captionUsesStyle(element: CaptionElement, style: CaptionStyle): boolean {
	return (Object.keys(style) as (keyof CaptionStyle)[]).every(
		(key) => JSON.stringify(element[key] ?? null) === JSON.stringify(style[key] ?? null),
	);
}
