# QA report: Clippster AI Video Editor launch film

**Result:** 1920x1080, 30 fps, 42.000 s, 1,260 frames, H.264 yuv420p (bt709), AAC stereo 48 kHz.
**Mix:** -16.2 LUFS integrated, -1.2 dBTP, LRA 2.4 LU (measured on `brag.mp4`).
**Source audited:** working tree at `32c5c1bb` (2026-12-28), including local files. No application files were changed.

## Not verified
- **The mix was not checked by ear, and the film was not watched in real time.** I can't listen. I checked it by measurement: loudness, peaks, voice level against everything else (9.9 to 19.1 dB clearance in the speech band per line), narration position in the final file, and frames. Please listen once before posting.
- **No real AI, backend, account or credit charge was used.** Nothing here shows real AI quality or speed.
- **The desktop app and its Rust export commands were not run.**

## Credit costs, checked against the current build
| Claim | Source | Result |
|---|---|---|
| Build 10, AI revision 5, example analysis 2 | `server/lib/clippster_server/ai/video_generation_policy.ex`, `@credit_costs` | Match. The harness read the numbers from this file, so the on-screen quotes are live. No example is used, so no 2-credit add-on |
| Planning uses no credits, needs a balance | `video_runs.ex` `open_plan_run` (balance must cover a build, 10), `VideoChatPanel.vue` | Match |
| Paid plan required, not Creator only | `client/src/utils/aiVideoAccess.ts` (basic, starter, creator, pro) | Match. Close card: "Paid plan and credits required" |
| Manual trims use no AI credits | `EditTimeline.vue` > `useSegmentTrim.ts` > `applyEdit`, which starts no AI run | Match |

## Shot-to-source checklist
| Film time | Shown | Source | Status |
|---|---|---|---|
| 0:00.9 | Lantern clears the last gate, 9:58.4 | Demo edit, shot s1 | Real Hyperframes render of the demo edit |
| 0:01.4-0:02.8 | Preview in the project page | `AIVideoSession.vue`, `ResultStage.vue`, `HyperframesPlayer.vue` | Real components, rendered frames in the player |
| 0:03.7-0:04.4 | New project, My media | `AIVideoCreator.vue`, `CreateAIVideoProjectDialog.vue` | Real |
| 0:05.2-0:06.8 | From library, three clips, Add 3 | `LibraryPicker.vue` | Real, demo library rows |
| 0:07.3-0:08.7 | "Yes, animated scenes and graphics", Create | `CreateAIVideoProjectDialog.vue` | Real |
| 0:09.1-0:13.3 | Two messages, plan updates | `VideoChatPanel.vue`, `VideoPlanCard.vue` | Real components, scripted replies |
| 0:16.2-0:17.0 | "Build this video · 10 credits", one click | `VideoChatPanel.vue` | Real, live quote |
| 0:17.1-0:18.5 | Working stage, labelled "Time cut" | `WorkingStage.vue`, `agent/run.ts`, `agent/tools.ts` | Real client run over scripted agent turns |
| 0:18.6-0:19.6 | Timestamps lock onto the timeline | `EditTimeline.vue` | Real timeline, amber markers are film graphics |
| 0:20.7-0:22.0 | Raw clip to first cut | Same source moment, raw and rendered | Real render |
| 0:23.8-0:26.1 | Revision, 5-credit note, new title | `VideoChatPanel.vue`, `useAIVideoProject.ts` `revise` | Real client run, scripted reply |
| 0:27.4-0:29.0 | Before and after on the same footage | Demo edit v1 and v2 | Real renders |
| 0:30.3-0:31.7 | End edge of "Near miss" dragged from 0:20.0 to 0:17.6 | `EditTimeline.vue`, `useSegmentTrim.ts`, `director/timing.ts` | Real. Shot 8.0 s to 5.6 s, total 30.0 s to 27.6 s |
| 0:32.1-0:34.0 | Tightened pair, landing at 0:32.9, cut at 0:33.1 | Demo edit v3 | Real render |
| 0:34.3-0:37.7 | Export, 9:16, Prepare video, Set framing, Export selected formats | `AIVideoExportDialog.vue`, `ManualPOIEditor.vue` | Real dialogs and framing, simulated rendering |
| 0:37.8-0:39.0 | 16:9 and 9:16 playing | `work/demo-project/exports/` | 16:9 is the Hyperframes render. 9:16 is an ffmpeg crop to the exact region set in the framing editor |
| 0:39.1-0:42.0 | Clippster lockup | `client/public/logo.svg`, `logo-titlebar.svg` | Real assets |

**Acceptance.** The plan totals 30 s (5+7+8+6+4). The opening shot and both exports come from the same final edit. BEAT THE CLOCK appears in both exports. The plan change, paid build, paid revision and manual trim are separate steps.

## Demo fixtures and simulated steps
- *Lantern Tide*, its three clips and their sound were drawn and synthesised for this film (`work/game/`). No third-party footage or samples, apart from CC0 interface sounds from the Brag library.
- Plan replies, AI replies and agent tool calls are scripted in `work/harness/`. The app's own code validated, compiled, saved, revised and trimmed the edit.
- The compiled documents were rendered with Hyperframes 0.10.80. The app bundles player 0.8.174. During filming, a frame-exact stand-in for the player element showed those renders, matched to the compiled document by hash. A separate live run with the real player element also played the project.
- The working-stage check result is a placeholder in the harness. A separate real `hyperframes check` on the first cut passed with no errors.
- Render and export progress are simulated and time is compressed. On screen: "Demo project. AI replies are simulated.", "Demo project. Export is simulated." and "Time cut".

## Differences from the brief
- `VideoPlanCard.vue` has timed text rows and no thumbnails. The opening thumbnail that changes is a film graphic beside the real card.
- Only the newest plan keeps a card in the chat, so the finish row moves in an updated card rather than sliding inside one card.
- The clips come from the library picker because it shows thumbnails. The Upload route lists file names only.
- The 9:16 copy is set in the app's "Manual framing editor". Its region was partly positioned off camera.

## Findings in the app (nothing changed)
1. **Timeline lanes jump while trimming.** At 28 of 73 tested drag positions, a graphics block drops to a second row and pushes the Video lane down. `EditTimeline.vue` line 141 compares floats exactly (`end <= block.start`). A small tolerance should fix it. The filmed drag uses positions that don't trigger it.
2. **Export dialog shifts under the pointer.** Ticking 9:16 adds a line of text and re-centres the dialog, which leaves the pointer over 1:1.

## Checks
- `hyperframes check`: 0 errors, contrast passed on every sample. Three layout warnings reviewed: the zoomed app canvas extends past the frame on purpose, and the close lockup grows by 1.2%.
- No black frames. Three still holds of 0.6 to 1.0 s are deliberate reading time (plan, "Planning is free", build button).
- First and last frames of every transition inspected. Fixed and rerendered: three one-frame flickers at export cuts, a moment of empty interface after Create, doubled digits as the timer lifts off, mismatched chat times, and a click that appeared to land on 1:1.
- Frame zero is the poster. It replaces a frame, so the runtime is unchanged.
- Windows interface fonts are replaced by metric-compatible open fonts in captures.
- `captions.srt` follows the measured start and end of each line and includes the gate chime and landing.
