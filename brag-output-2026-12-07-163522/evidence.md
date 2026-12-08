# Evidence: how each scene of brag.mp4 was made

Source: `clippster-mono` @ `a84cc52` (Dec 7 2026, "Enhance media management and compatibility handling"). Skill: `/brag-lite` was not installed; the current lightweight equivalent in `latent-spaces/brag` @ `0637943` is `/brag-slim` (`skills/brag-slim/SKILL.md`), and that is what was followed.

## Limitation (read first)

**No AI ran for this film.** This session could not reach the Clippster Phoenix server, a signed-in account with credits, or the Tauri desktop runtime. So the planning reply, the plan, the build progress and the finished edit are **hand-authored fixtures**, written in the exact shapes the real pipeline uses:

- Plan: the server planner's `set_plan` schema (`server/lib/clippster_server/ai/video_planner.ex`). The reply text is the planner's own default message, `@default_message`.
- Edit + scene files: the agent's `EditDocument` (`client/src/ai-video/types.ts`) and composition-file format, checked against the files in `.tmp-ai-video-qa/project/compositions/`.
- Build progress: the same `onSourcesIndexed` / `onProgress` callbacks that `agent/run.ts` reports.

The plan and the scenes were **not** produced by Claude Opus through `VideoPlanner` or `VideoAgent`. The film does not claim a particular run: it shows the real UI driven through a fixture project. The end card says "Demo project data".

**Everything else is the real code.** That covers the real Vue pages and components, `useAIVideoProject` (the stage machine, `sendPlan`, `build`, `editText`, `exportVideo`), the real compiler (`compileDocument`), the real runtime helpers (`syncWorkspace`, `exportFiles`), the real Hyperframes sidecar (`client/src-tauri/sidecars/hyperframes-renderer/lib/{workspace,server,render}.mjs`, run in Node), `@hyperframes/player` 0.8.174 in the app, and `@hyperframes/producer` 0.8.174 for the export.

### What was replaced, and how (`staging-harness.zip`)

| Boundary | Replacement | File |
|---|---|---|
| `@tauri-apps/*` | Stubs. `invoke` goes to a local bridge that answers with ffprobe/ffmpeg on the real files and runs the real Hyperframes sidecar ops (`initWorkspace`, `linkMedia`, `writeFile`, `serve`, `render`). The native file picker returns the four demo files. | `clip/client/stage/stubs/*`, `clip/stage-bridge/bridge.mjs` |
| `src/ai-video/api.ts` (Clippster server) | In-memory store. Policy values are the real ones from `video_generation_policy.ex`: generate 10, revise 5, reference 2 credits, 3600 s max. | `stage/fixture/api.ts` |
| `src/ai-video/agent/run.ts` (paid agent run) | Walks the real callbacks, each held at a gate. It writes the fixture scene files and edit into the **real** workspace through `linkProjectMedia` and `syncWorkspace`. | `stage/fixture/agent-run.ts`, `stage/fixture/data.ts`, `stage/fixture/compositions/*.html` |
| `src/ai-video/analysis/sources.ts` (clip labelling) | Cuts 4 s segments from the real durations and gives them fixture labels | `stage/fixture/sources.ts` |
| App shell startup (`App.vue` side effects) | `StageApp.vue`: the real `TitleBar`, `Toast` and router-view, plus the real `DashboardLayout` for the project grid | `stage/StageApp.vue`, `stage/main.ts` |

The swaps are made by `vite.stage.config.ts`. Nothing in `clippster-mono` was modified.

### Demo data (all fictional)
- Account `nova_plays` (Pro plan) and earlier projects "Weekly highlights #12" and "Stream schedule promo".
- Supplied media `night-race.mp4`, `boss-arena.mp4`, `photo-finish.mp4` and `season-3-key-art.png` are original procedural footage made for this film (`gen.html`), with no real game, person or brand. See `evidence/supplied-media-contact-sheet.png`.
- The export folder is shown as `C:\Users\nova\Videos\` to match the Windows title bar. The bridge maps it to the real output folder. The real `videoDir()` would return the user's own Videos folder.

## Verified flow (what the film is allowed to say)
- **Planning is free; building is paid.** `VideoChatPanel.vue:158` shows "Planning is free · building uses N credits". `useAIVideoProject.ts:598` `sendPlan` returns a plan, not a video. The Build button (`VideoChatPanel.vue:207`) shows "Build this video · 10 credits".
- **The first message is not a render.** `stage` is `setup` until `build()` (`useAIVideoProject.ts:643`) sets `running='generate'` (line 658). `WorkingStage` then shows its steps, and a document only exists after the run.
- **Chat changes cost credits; direct edits don't.** After a build, chat calls `revise()` (line 706), a paid agent run with the note "Changes use 5 credits each" (`VideoChatPanel.vue:157`). Timeline and Properties edits use `applyEdit` / `editText` / `applyComposition` (lines 780–808): local, with undo, no AI.
- **Export.** Header **Export** (`AIVideoSession.vue:17`) opens `AIVideoExportDialog`. **Export video** calls `exportVideo()` (`useAIVideoProject.ts:850`), which runs `ws.render()` (line 867) through the Hyperframes sidecar with `exportFiles()` (`runtime/project.ts:79`), then registers the file in the clip library.
- **Example video is optional** and "copies how it's edited, never its footage or music" (`CreateAIVideoProjectDialog.vue:59`). Not used. **Music is optional** and only uploaded or picked from the library ("Without a song, your clips keep their own sound", line 84). Nothing generates music. Not used.

## Scene-by-scene sources

Capture files are in `work/cap-final/` (listed in `evidence/capture-manifest.json`). They were captured at 1600×900, device scale 2.5, with real clicks and typing in Chrome via Playwright (`capture.py`).

| # | Film time | Captured states | Real code on screen | Real vs fixture |
|---|---|---|---|---|
| 1 Hook | 0.0–3.5 | `085-result-lanes` (blurred background) | — | Captions and logo (`public/logo-icon.svg`, `public/logo.svg`) |
| 2 My media | 3.5–7.0 | `001-pre-new-project` … `009-pre-create` | `AIVideoCreator.vue:11` New project; `CreateAIVideoProjectDialog.vue:22` My media, `:45` Upload, `:132` "Yes, animated scenes and graphics" | Real dialog and real `select`. The picker result is the 4 demo files. `inspect_ai_media` was answered by ffprobe on those files. |
| 3 Describe | 7.0–11.0 | `010-session-new`, `011…043-typing` (one per word), `044-pre-send`, `045-plan-pending` | `VideoChatPanel.vue` greeting and composer (`:149` placeholder), `ChatComposer` send | Real composer. Typing compressed to about 2.6 s. |
| 4 Plan | 11.0–15.0 | `046-plan-arrived`, `047…077-plan-scroll` | `VideoPlanCard.vue:35` "Designed scene" / "Your footage" + media names | **Fixture plan** (shape from `set_plan`), shown by the real card. Highlights and tags are film overlays. |
| 5 Build | 15.0–18.0 | `078-pre-build`, `079-working-0`, `080…082-working-build-*` | `VideoChatPanel.vue:207` button; `WorkingStage.vue` steps | Real control and real stage switch. **Fixture progress** ("Found 7 good moments" is the real count of fixture segments). Labelled "Build time sped up". |
| 6 Play | 18.0–22.0 | `085-result-lanes`, `086…206-play` (121 real seeks, 0.6→4.6 s) | `ResultStage.vue:220` `HyperframesPlayer`; `EditTimeline.vue` (Text lane collapsed with its own button, `:264`); Graphics vs Video lanes (`timelineTracks.ts`) | Player frames come from the app's own player. The served composition was compiled by the real `compileDocument` from fixture scenes plus the real supplied clips. |
| 7 Make it yours | 22.0–25.5 | `207-pre-callout-block`, `208-callout-selected`, `209/210`, `211…224-field-typing`, `225…270-after` | `ShotInspector.vue:161` `SceneVariableFields` "Second line"; `useAIVideoProject.ts:811` `editText` | **Real direct edit.** The stage log shows only `updateSession` (no agent run), and the player reloaded with "BIGGER BOSSES." |
| 8 Export | 25.5–28.0 | `271-pre-export`, `272-export-dialog`, `273-pre-export-video`, `274…308-exporting`, `309-export-done` | `AIVideoExportDialog.vue`; `exportVideo` → sidecar `render` | **Real render.** It took 95 s, compressed to 0.9 s and labelled "Render sped up". Output: `evidence/app-export-season-3-premiere-teaser.mp4` (16.0 s, 1920×1080, 480 frames). |
| 9 End card | 28.0–30.0 | — | Brand assets | "Demo project data" note |

### Checks
- **Preview = export.** `evidence/player-vs-export-parity.png` compares the app's player (left) with the exported MP4 (right) at 3.5 s and 9.2 s, after the edit. The frames match.
- **Bridge log** (`evidence/bridge-log.ndjson`): `initWorkspace` ×1, `linkMedia` ×2, `writeFile` ×12, `serve` ×1, `render` ×1 (`duration: 16`, no warnings). Native commands: `inspect_ai_media` ×4, `generate_thumbnail_at_timestamp` ×4, `encode_image_for_ai` ×1.
- **Stage log** (`evidence/stage-log.json`): `createSession` → indexing gates → `sendPlanMessage` + gate `plan` → `runAgent` + gates `build-*` → `updateSession` (text edit) → `updateSession` (rename). There is no `revise`.
- **Page errors during capture:** none.

## Final file checks (`brag.mp4`)
- H.264 1920×1080, 30 fps, **900 frames**, 30.000 s. AAC 48 kHz stereo, 30.000 s.
- Frame 0 is the poster (`brag.jpg`, the settled hook frame at 2.8 s).
- Frames pulled from the encoded file at every planned time and at every cut boundary (3.5, 7.0, 11.0, 15.0, 18.0, 22.0, 25.5, 28.0) match the plan. Cuts between places dip through the background, and no busy layouts are crossfaded.
- Loudness: −13.1 LUFS integrated, peak −1.5 dBFS.

## Tools fetched
Into the cloud workspace only: the client's npm dependencies (`npm install --ignore-scripts`), and `@hyperframes/core|producer`, `hyperframes` 0.8.174, `gsap` 3.14.2 and `puppeteer-core` 25.14.0 for the sidecar. Chrome, ffmpeg, Playwright and Inter were already there. Nothing was installed on your machine.
