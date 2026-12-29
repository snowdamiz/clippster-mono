import type { EditorCore } from "../core";
import type { TCanvasSize } from "../types/project";
import {
	UpdateCaptionTracksCommand,
	UpdateClipTemplateCommand,
	UpdateProjectSettingsCommand,
} from "../lib/commands";
import { getCaptionElements } from "../lib/timeline-captions";
import { applyTemplateCaptions } from "./captions";
import { createTemplateState, getClipTemplate } from "./catalog";
import { detectBigMoment, detectFacecam } from "./clip-analysis";
import { DESIGN_HEIGHT, DESIGN_WIDTH } from "./draw-kit";
import { recallRegions } from "./region-memory";
import { loadTemplateFonts } from "./render";
import type { ClipTemplate, ClipTemplateState } from "./types";

const getState = (editor: EditorCore): ClipTemplateState | null =>
	editor.project.getActiveOrNull()?.settings.clipTemplate ?? null;

/** The editor names projects after the clip, with a suffix nobody wants in a headline. */
const clipTitle = (projectName: string) => projectName.replace(/\s+-\s+Video Project$/, "").trim();

const isPortrait = ({ width, height }: TCanvasSize) =>
	Math.abs(width / height - DESIGN_WIDTH / DESIGN_HEIGHT) < 0.01;

/** Set the layout, canvas and captions for a template in one undo step. */
export async function applyClipTemplate(editor: EditorCore, id: string): Promise<void> {
	const template = getClipTemplate(id);
	const project = editor.project.getActiveOrNull();
	if (!template || !project) return;
	const projectId = project.metadata.id;

	// Caption lines are measured to fit, which needs the real font.
	await loadTemplateFonts(template);
	const current = editor.project.getActiveOrNull();
	if (current?.metadata.id !== projectId) return;

	const before = current.settings.clipTemplate ?? null;
	const state = createTemplateState(id, before);
	state.texts.title ??= clipTitle(current.metadata.name);
	const { canvasSize } = current.settings;
	const canvas = isPortrait(canvasSize) ? canvasSize : { width: DESIGN_WIDTH, height: DESIGN_HEIGHT };

	editor.command.executeMacro({
		commands: [
			new UpdateProjectSettingsCommand({ canvasSize: canvas, clipTemplate: state }),
			new UpdateCaptionTracksCommand((tracks) =>
				applyTemplateCaptions({
					tracks,
					words: editor.transcript.getWords(),
					template,
					previous: getClipTemplate(before?.id),
					canvas,
				}),
			),
		],
	});
	if (getCaptionElements(editor.timeline.getTracks()).length === 0) {
		captionWhenTranscriptArrives(editor, template, projectId);
	}
}

/** The transcript loads after the editor opens, often later than the template is applied. */
function captionWhenTranscriptArrives(editor: EditorCore, template: ClipTemplate, projectId: string): void {
	const unsubscribe = editor.transcript.subscribe(() => {
		const words = editor.transcript.getWords();
		if (words.length === 0) return;
		unsubscribe();
		const project = editor.project.getActiveOrNull();
		const captioned = getCaptionElements(editor.timeline.getTracks()).length > 0;
		if (captioned || project?.metadata.id !== projectId || project.settings.clipTemplate?.id !== template.id) return;
		editor.command.execute({
			command: new UpdateCaptionTracksCommand((tracks) =>
				applyTemplateCaptions({ tracks, words, template, previous: null, canvas: project.settings.canvasSize }),
			),
		});
	});
}

export function removeClipTemplate(editor: EditorCore): void {
	const state = getState(editor);
	if (state) editor.command.execute({ command: new UpdateClipTemplateCommand(state, null) });
}

export function updateTemplate(editor: EditorCore, patch: Partial<ClipTemplateState>, mergeKey?: string): void {
	const state = getState(editor);
	if (!state) return;
	editor.command.execute({ command: new UpdateClipTemplateCommand(state, { ...state, ...patch }, mergeKey) });
}

/**
 * Find the facecam and the big moment, for whichever the user has not set. Not an undo
 * step: undoing past it should not bring back a wrong crop.
 */
export async function fillInFromClip(editor: EditorCore, signal: AbortSignal): Promise<{ facecamFound: boolean }> {
	const project = editor.project.getActiveOrNull();
	const start = getState(editor);
	if (!project || !start) return { facecamFound: false };
	const projectId = project.metadata.id;

	const save = (change: (state: ClipTemplateState) => ClipTemplateState) => {
		const now = editor.project.getActiveOrNull();
		const state = now?.settings.clipTemplate;
		if (signal.aborted || now?.metadata.id !== projectId || !state) return;
		new UpdateClipTemplateCommand(state, change(state)).execute();
	};

	const facecam = async () => {
		if (start.regions.facecam) return true;
		const remembered = await recallRegions(project.settings.sourceProjectId);
		const found = remembered?.facecam ?? (await detectFacecam(editor, signal));
		if (!found) return false;
		save((state) => ({
			...state,
			regions: {
				facecam: state.regions.facecam ?? found,
				gameplay: state.regions.gameplay ?? remembered?.gameplay ?? null,
			},
		}));
		return true;
	};
	const bigMoment = async () => {
		if (start.peak !== null) return;
		const peak = await detectBigMoment(editor, signal);
		if (peak !== null) save((state) => ({ ...state, peak: state.peak ?? peak }));
	};

	const [face] = await Promise.allSettled([facecam(), bigMoment()]);
	if (face.status === "rejected") throw face.reason;
	return { facecamFound: face.value };
}
