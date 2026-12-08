import type { CaptionLine } from "../types/timeline";

export type CaptionOutputLanguage = "original" | "en" | "es";
const batchSize = 24;

export function translatedCaptionLine(line: CaptionLine, text: string): CaptionLine {
	const tokens = text.trim().split(/\s+/);
	// Translated words do not correspond to spoken words. The entire cue keeps its original timing.
	return {
		...line,
		text,
		words: tokens.map((word) => ({ word, start: line.startTime, end: line.endTime })),
	};
}

export async function translateCaptionLines(
	lines: CaptionLine[],
	target: Exclude<CaptionOutputLanguage, "original">,
	onProgress: (message: string) => void,
): Promise<CaptionLine[]> {
	const api = (await import("@/services/api")).default;
	const output: CaptionLine[] = [];
	for (let offset = 0; offset < lines.length; offset += batchSize) {
		const batch = lines.slice(offset, offset + batchSize);
		onProgress("Translating subtitles (" + (output.length + 1) + " of " + lines.length + ")…");
		const { data } = await api.post<{ translations: string[] }>("/clips/translate-captions", {
			target,
			cues: batch.map(({ text }) => text),
			context: lines.slice(Math.max(0, offset - 2), offset).map(({ text }) => text),
		}, { timeout: 120_000 });
		if (!Array.isArray(data.translations) || data.translations.length !== batch.length ||
			data.translations.some((text) => typeof text !== "string" || !text.trim())) {
			throw new Error("Caption translation returned an incomplete result. Please try again.");
		}
		output.push(...batch.map((line, index) => translatedCaptionLine(line, data.translations[index])));
	}
	return output;
}
