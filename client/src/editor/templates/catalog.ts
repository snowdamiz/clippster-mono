import type { ClipTemplate, ClipTemplateState, TemplateCategory } from "./types";
import { GAMEPLAY_TEMPLATES } from "./definitions/gameplay";
import { REACTION_TEMPLATES } from "./definitions/reaction";
import { RETRO_TEMPLATES } from "./definitions/retro";
import { STORY_TEMPLATES } from "./definitions/story";

/**
 * Quick-edit templates, all drawn with Canvas 2D: no API, SDK or per-export cost.
 * Saved projects refer to a template by id, so never rename or reuse one.
 */
export const CLIP_TEMPLATES: readonly ClipTemplate[] = [
	...GAMEPLAY_TEMPLATES,
	...REACTION_TEMPLATES,
	...STORY_TEMPLATES,
	...RETRO_TEMPLATES,
];

export const TEMPLATE_CATEGORIES: { id: TemplateCategory; label: string }[] = [
	{ id: "gameplay", label: "Gameplay" },
	{ id: "reaction", label: "Reaction" },
	{ id: "story", label: "Story" },
	{ id: "retro", label: "Retro" },
];

const templatesById = new Map(CLIP_TEMPLATES.map((template) => [template.id, template]));

export function getClipTemplate(id: string | null | undefined): ClipTemplate | null {
	return (id && templatesById.get(id)) || null;
}

/** Start a template, or switch to another one without losing words, areas or the big moment. */
export function createTemplateState(id: string, previous?: ClipTemplateState | null): ClipTemplateState {
	return {
		id,
		boxes: {},
		texts: { ...previous?.texts },
		mark: null,
		peak: previous?.peak ?? null,
		regions: previous?.regions ?? { facecam: null, gameplay: null },
	};
}

/** Without a chosen moment, build up to a point where most clips have paid off. */
export function resolvePeak(peak: number | null, duration: number): number {
	return Math.min(Math.max(0, peak ?? duration * 0.6), Math.max(0, duration));
}

/** The editor names projects after the clip, with suffixes nobody wants in a headline. */
export const clipTitleFromProject = (projectName: string) =>
	projectName.replace(/(\s+\(Raw\))?\s+-\s+Video Project$/, "").trim();
