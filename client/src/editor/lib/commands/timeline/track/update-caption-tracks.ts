import { Command } from "../../../../lib/commands/base-command";
import type { TimelineTrack } from "../../../../types/timeline";
import { EditorCore } from "../../../../core";
import { cloneCaptionTracksForUndo } from "../element/update-caption-element";

/** Replace, restyle or remove all captions in a single undo step. */
export class UpdateCaptionTracksCommand extends Command {
	private savedState: TimelineTrack[] | null = null;

	constructor(private readonly update: (tracks: TimelineTrack[]) => TimelineTrack[]) {
		super();
	}

	execute(): void {
		const editor = EditorCore.getInstance();
		const tracks = editor.timeline.getTracks();
		this.savedState = cloneCaptionTracksForUndo(tracks);
		editor.timeline.updateTracks(this.update(tracks));
	}

	undo(): void {
		if (this.savedState) {
			EditorCore.getInstance().timeline.updateTracks(this.savedState);
		}
	}
}
