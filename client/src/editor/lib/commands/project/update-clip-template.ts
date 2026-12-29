import { Command } from "../base-command";
import { EditorCore } from "../../../core";
import type { ClipTemplateState } from "../../../templates/types";

/**
 * One change to the project's template. Changes that share a `mergeKey` (typing in a
 * field, moving a slider, dragging a box) collapse into one undo step.
 */
export class UpdateClipTemplateCommand extends Command {
	constructor(
		private readonly previous: ClipTemplateState | null,
		private next: ClipTemplateState | null,
		private readonly mergeKey?: string,
	) {
		super();
	}

	private apply(state: ClipTemplateState | null): void {
		const editor = EditorCore.getInstance();
		const project = editor.project.getActive();
		if (!project) return;
		editor.project.setActiveProject({
			project: {
				...project,
				settings: { ...project.settings, clipTemplate: state },
				metadata: { ...project.metadata, updatedAt: new Date() },
			},
		});
		editor.save.markDirty();
	}

	execute(): void {
		this.apply(this.next);
	}

	undo(): void {
		this.apply(this.previous);
	}

	canMergeWith(next: Command): boolean {
		return next instanceof UpdateClipTemplateCommand && !!this.mergeKey && this.mergeKey === next.mergeKey;
	}

	mergeWith(next: Command): void {
		if (next instanceof UpdateClipTemplateCommand) this.next = next.next;
	}
}
