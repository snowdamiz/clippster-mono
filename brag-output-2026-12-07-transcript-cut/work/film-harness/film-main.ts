// Film harness: real EditorCore + real EditorLayout, project built in memory from a documented fixture.
// Bypasses Tauri project storage (no DB); everything else is the app's own code.
import { createApp } from "vue";
import { createPinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";
import "../src/style.css";
import "../src/fonts.css";
import { EditorCore } from "@/editor/core";
import { buildDefaultScene } from "@/editor/lib/scenes";
import { DeleteTranscriptWordsCommand } from "@/editor/lib/commands/transcript";
import Film from "./Film.vue";

const fx = await (await fetch("/film-assets/fixture.json")).json();
const blob = await (await fetch("/film-assets/final-round.mp4")).blob();
const file = new File([blob], "final-round.mp4", { type: "video/mp4", lastModified: 1796600000000 });

const editor = EditorCore.getInstance();
const scene = buildDefaultScene({ name: "Main scene", isMain: true });
const project: any = {
	metadata: { id: "film-project", name: "Final round", duration: fx.duration, createdAt: new Date(), updatedAt: new Date() },
	scenes: [scene],
	currentSceneId: scene.id,
	settings: { fps: 30, canvasSize: { width: 1920, height: 1080 }, originalCanvasSize: null, background: { type: "color", color: "#000000" } },
	version: 1,
};
editor.project.setActiveProject({ project });
editor.scenes.initializeScenes({ scenes: [scene], currentSceneId: scene.id });
editor.media.setAssets({
	assets: [{ id: "media-final-round", name: "final-round.mp4", type: "video", file, url: URL.createObjectURL(file), width: 1920, height: 1080, duration: fx.duration, fps: 30, isHydrated: true } as any],
});
const tracks = editor.timeline.getTracks();
const main: any = tracks.find((t: any) => t.isMain) ?? tracks[0];
const el = fx.tracks[0].elements[0];
main.elements = [{ ...el, transform: { position: { x: 0, y: 0 }, scale: 1, rotate: 0 } }];
main.name = "Main Video";
editor.timeline.updateTracks(tracks);
editor.transcript.setWords(fx.words);

(window as any).__film = { editor, DeleteTranscriptWordsCommand, fx };

const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/:p(.*)*", component: { render: () => null } }] });
createApp(Film).use(createPinia()).use(router).mount("#app");
