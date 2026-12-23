import { Command } from '../lib/commands/base-command';
import type { EditorCore } from '../core';
import type { TimelineTrack, TScene } from '../types/timeline';
import { buildDefaultScene } from '../lib/scenes';

export class NewMulticamScene extends Command {
  private readonly previous: string;
  private readonly scene: TScene;
  constructor(
    private editor: EditorCore,
    tracks: TimelineTrack[]
  ) {
    super();
    this.previous = editor.scenes.getActiveScene().id;
    this.scene = { ...buildDefaultScene({ name: 'Multicam', isMain: false }), tracks };
  }
  execute() {
    const { scenes } = this.editor;
    scenes.setScenes({ scenes: [...scenes.getScenes(), this.scene] });
    void scenes.switchToScene({ sceneId: this.scene.id });
  }
  undo() {
    const { scenes } = this.editor;
    void scenes.switchToScene({ sceneId: this.previous });
    scenes.setScenes({ scenes: scenes.getScenes().filter((s) => s.id !== this.scene.id) });
  }
}

export class MulticamEdit extends Command {
  private readonly sceneId: string;
  private readonly before: TimelineTrack[];
  constructor(
    private editor: EditorCore,
    private after: TimelineTrack[]
  ) {
    super();
    this.sceneId = editor.scenes.getActiveScene().id;
    this.before = editor.timeline.getTracks();
  }
  private apply(tracks: TimelineTrack[]) {
    const { scenes, timeline } = this.editor;
    if (scenes.getActiveScene().id === this.sceneId) timeline.updateTracks(tracks);
    else
      scenes.setScenes({
        scenes: scenes.getScenes().map((s) => (s.id === this.sceneId ? { ...s, tracks } : s)),
      });
  }
  execute() {
    this.apply(this.after);
  }
  undo() {
    this.apply(this.before);
  }
}
