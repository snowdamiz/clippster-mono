import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ tracks: [] as any[], editor: null as any }));

vi.mock("../../../core", async () => {
	const { TranscriptManager } = await import("../../../core/managers/transcript-manager");
	const { CommandManager } = await import("../../../core/managers/commands");
	const editor: any = {
		command: new CommandManager(),
		timeline: {
			getTracks: () => state.tracks.map((t) => ({ ...t, elements: t.elements.map((e: any) => ({ ...e })) })),
			updateTracks: (next: any[]) => {
				state.tracks = next;
			},
		},
		project: { getActive: () => ({ settings: { fps: 30 } }) },
	};
	editor.transcript = new TranscriptManager(editor);
	state.editor = editor;
	return { EditorCore: { getInstance: () => editor } };
});

import { DeleteTranscriptWordsCommand } from "./delete-transcript-words";

const FRAME = 1 / 30;
const words = [
	{ word: "The", start: 0.4, end: 0.65 },
	{ word: "final", start: 0.66, end: 1.1 },
	{ word: "shot,", start: 1.11, end: 1.5 },
	{ word: "and", start: 1.7, end: 1.9 },
	{ word: "honestly", start: 1.91, end: 2.4 },
	{ word: "panicking,", start: 2.41, end: 3.0 },
	{ word: "and", start: 3.2, end: 3.4 },
	{ word: "I", start: 3.41, end: 3.5 },
	{ word: "hit", start: 3.51, end: 3.7 },
	{ word: "it.", start: 3.71, end: 3.9 },
];

function mainTrack(duration: number) {
	return {
		id: "main",
		name: "Main Video",
		type: "video",
		isMain: true,
		hidden: false,
		muted: false,
		elements: [
			{ id: "take", type: "video", name: "take", mediaId: "m", startTime: 0, duration, trimStart: 0, trimEnd: 0, muted: false, hidden: false, opacity: 1 },
		],
	};
}

/** Map a timeline time to source time through the current main-track segments. */
function timelineToSource(t: number): number | null {
	const els = state.tracks[0].elements;
	for (const el of els) {
		if (t >= el.startTime - 1e-6 && t < el.startTime + el.duration + 1e-6) return el.trimStart + (t - el.startTime);
	}
	return null;
}

function timelineDuration(): number {
	return Math.max(...state.tracks[0].elements.map((e: any) => e.startTime + e.duration));
}

describe("DeleteTranscriptWordsCommand", () => {
	beforeEach(() => {
		state.tracks = [mainTrack(4.3)];
		state.editor.command.clear();
		state.editor.transcript.setWords(words.map((w) => ({ ...w })));
	});

	it("shifts words after the cut so they stay on the audio they label", () => {
		state.editor.command.execute({ command: new DeleteTranscriptWordsCommand(3, 5) });

		const after = state.editor.transcript.getWords();
		expect(after.map((w: any) => w.word)).toEqual(["The", "final", "shot,", "and", "I", "hit", "it."]);
		expect(timelineDuration()).toBeCloseTo(4.3 - (3.0 - 1.7), 1);

		for (const w of after) {
			const original = words.find((o) => o.word === w.word && (o.start >= 3.2 || o.start < 1.7) && Math.abs(o.end - o.start - (w.end - w.start)) < 1e-9)!;
			const source = timelineToSource(w.start);
			expect(source).not.toBeNull();
			expect(Math.abs((source as number) - original.start)).toBeLessThanOrEqual(FRAME);
			expect(w.end).toBeLessThanOrEqual(timelineDuration() + FRAME);
		}
	});

	it("undo restores the original words and timeline in one step, redo re-applies", () => {
		const beforeTracks = state.editor.timeline.getTracks();
		state.editor.command.execute({ command: new DeleteTranscriptWordsCommand(3, 5) });
		const cutWords = state.editor.transcript.getWords();

		state.editor.command.undo();
		expect(state.editor.transcript.getWords()).toEqual(words);
		expect(state.editor.timeline.getTracks()).toEqual(beforeTracks);

		state.editor.command.redo();
		expect(state.editor.transcript.getWords()).toEqual(cutWords);
	});

	it("keeps two marked ranges in sync when deleted back-to-front (strikethrough commit order)", () => {
		state.editor.command.execute({ command: new DeleteTranscriptWordsCommand(9, 9) });
		state.editor.command.execute({ command: new DeleteTranscriptWordsCommand(3, 5) });
		const after = state.editor.transcript.getWords();
		expect(after.map((w: any) => w.word)).toEqual(["The", "final", "shot,", "and", "I", "hit"]);
		const hit = after[after.length - 1];
		expect(Math.abs((timelineToSource(hit.start) as number) - 3.51)).toBeLessThanOrEqual(FRAME);
	});
});
