import { describe, expect, it } from "vitest";
import { translatedCaptionLine } from "./translate-captions";

describe("translated captions", () => {
	it.each([
		["Nice to meet you", "Mucho gusto"],
		["¿Qué estás haciendo?", "What are you doing?"],
	])("preserves cue timing when translating %s to %s", (source, translated) => {
		const line = {
			text: source,
			startTime: 2.5,
			endTime: 4.25,
			words: [{ word: source, start: 2.5, end: 4.25 }],
		};

		const result = translatedCaptionLine(line, translated);

		expect(result.text).toBe(translated);
		expect(result.words.map(({ word }) => word).join(" ")).toBe(translated);
		expect(result.words.every(({ start, end }) => start === 2.5 && end === 4.25)).toBe(true);
		expect(line.text).toBe(source);
	});
});
