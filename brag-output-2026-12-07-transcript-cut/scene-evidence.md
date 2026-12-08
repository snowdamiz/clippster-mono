# Scene-to-source evidence: Clippster transcript cut film

Repo: `clippster-mono` @ `a84cc52e`, **plus one uncommitted fix made for this film** (see "The fix" below). Paths are under `client/src/editor/`. Line numbers refer to the patched working tree.

## How the film was made
- **Real app, not a mock-up.** The film's harness (`work/film-harness/`) mounts the app's own `EditorLayout.vue` against the real `EditorCore` singleton in headless Chrome (Vite 6, the client's own dependencies and CSS). On screen are the real panel rail, `TranscriptView.vue`, `PreviewPanel` (real decode and compositing), and `Timeline.vue` (real filmstrip, waveform, ruler and zoom). The Properties panel is collapsed with its own toggle.
- **Real interaction.** Playwright drives the browser with real mouse and keyboard events: a drag across the word spans, a click on the selection bar's Delete, a click on Delete in `ConfirmDialog`, then Ctrl+Z and Ctrl+Shift+Z. Every state change goes through `editor.command.execute` / `undo` / `redo`.
- **Staged (disclosed).** The project is built in memory with `project.setActiveProject`, `scenes.initializeScenes` and `media.setAssets` (`work/film-harness/film-main.ts`), because Tauri project storage and the database aren't available outside the desktop app. The transcript is set with `editor.transcript.setWords`, which is the same path `project-loader.ts` uses.
- **Fixtures (disclosed on screen as "Fictional clip · synthesized voice · real Clippster editor").** The clip `final-round.mp4` is a procedurally drawn target-range scene. The voice is Kokoro TTS (`am_michael`), and the sentence is fictional. Word timestamps (`fixture.json`) were placed by hand from the take's spectrogram, standing in for Whisper output. Phrase edges come from measured onsets, so both cut points fall in digital silence.
- **Playback capture.** Frames were captured by seeking frame-by-frame (`playback.seek`), with `getIsPlaying` reporting true so the transport shows the pause icon. In live playback the transcript clock is throttled to 10 Hz (`composables/usePlaybackClock.ts:15`), so the real highlight steps a little more coarsely than in the film.
- **Post-production overlays:** camera crop, cursor, the connector from the selection to its interval, captions and keycaps, and the end card. **The gap-closing slide (13.35–14.70 s) is an interpolation between the real before and after timeline captures.** The app applies the ripple instantly and then re-fits the timeline zoom to the new duration (`composables/timeline/useTimelineZoom.ts:46-54`). The film lands on that real re-fitted state.
- **Audio.** The original take is the source WAV. The edited take is rebuilt sample-for-sample from the element list the real command produced (`startTime`/`duration`/`trimStart`, captured in `meta.json → after_cut.model`). Speech is audible from the video element itself, and ripple delete removes it with the video. No separate audio track exists in this project.

## Execution and confirmation sequence (verified)
| Step | Code | What happens |
|---|---|---|
| Press on a word | `TranscriptView.vue:864` `onWordMouseDown` | Sets the anchor, start and end to that index. |
| Drag | `:873` `onWordMouseEnter` | Extends the selection to min/max(anchor, index). |
| Release | `:879` `onWordMouseUp` | Keeps a multi-word range. A single word is cleared here, and the click handler re-selects it and seeks. |
| Selection bar | template `~:1310-1340` | Shows `m:ss–m:ss` (0:02–0:04), **Split**, **Delete** ("Delete selected words and ripple-delete from timeline", `:1331`) and ✕. |
| Delete | `:922` `deleteSelectedWords` | Stores a pending action and opens the confirmation. **Nothing changes yet.** |
| Confirm | `ConfirmDialog` `:1454`, `handleDeleteConfirm` `:977` | Title "Delete transcript words", Cancel/Delete. Confirm runs `new DeleteTranscriptWordsCommand(start, end)` through `editor.command.execute`. |
| Command | `lib/commands/transcript/delete-transcript-words.ts:36` | Runs `RippleDeleteTimeRangeCommand(startWord.start, endWord.end)`, splices the words, and **(fix)** shifts later words left by the deleted duration. |
| Ripple | `lib/commands/timeline/element/ripple-delete-time-range.ts:82,113` | Splits the containing element, removes the middle, sets the right part's `trimStart` to 4.773, and collapses main-track gaps. |
| Undo / Redo | `core/managers/commands.ts:34,43` | One history entry restores both the timeline and the transcript. Redo re-executes. |

Marked-word deletion (strikethrough mode, `:937 commitStrikethrough`) uses the same dialog. It deletes each contiguous run back-to-front, **as one undo step per run**. It is not shown in the film.

## The fix (made with your approval, uncommitted)
`delete-transcript-words.ts` ripple-deleted the timeline but left every later word's timestamp unchanged. The 4-word tail "and I hit it." stayed stamped at 4.953–5.815 s on a timeline that now ended at 4.227 s. Those words never highlighted, and clicking them sought past the end. The fix adds 12 lines (`:13, :29, :49-56`) that shift the later words by the deleted duration. The new `delete-transcript-words.test.ts` maps every surviving word back through the rippled timeline to source time. On the original code, 2 of 3 tests fail; with the fix, 3 of 3 pass.

## Measured results
- Model: 19 words → 12. Timeline 6.300 s → 4.227 s. Elements `[0, 2.716, trim 0]` and `[2.700, 1.527, trim 4.773]`. Undo stack 1 → undo 0 / redo 1 → redo 1 / 0.
- Transcript sync: on **263/265** highlighted playback frames, the highlighted word contains the source time actually playing (±0.08 s, the panel's own grace at `:706`). The two near-misses (1–3 ms over) come from a real half-frame offset: `collapseMainVideoTrackGaps` snaps the right segment's start to frame 81 (2.700 s), while the words shift by the exact 2.057 s (`lib/timeline/main-track-layout.ts:29`). The left segment also overlaps it by 16 ms. Both effects are inaudible here because both ends are in silence.
- Encoded file: 1920×1080, 30 fps, 750 frames, 25.000 s, H.264 + AAC 48 kHz. Audio lag against the speech stem is 0 samples. Sampled frames match their composed frames at 31–46 dB PSNR. Speech is about −21 dBFS RMS and the music bed under it about −43 dBFS. Within ±10 ms of the edit seam the peak is 0.0018, so there is no click.

## Text correction vs. removal
Double-click → retype → Enter runs `UpdateTranscriptWordCommand` (`update-transcript-word.ts:30`). It changes only `word`, not the timeline or the audio, so a spelling fix never regenerates speech. Clearing a word's text to empty runs `DeleteTranscriptWordsCommand` instead (`TranscriptView.vue:829`), which removes its spoken interval. The film shows only removal, and it makes no claim of automatic filler or silence removal.

## Scene map
| Scene | Time | Source state(s) | Notes |
|---|---|---|---|
| 1 Hook | 0.0–2.5 | `establish` | Title overlay. Frame 0 is the poster (from 11.2 s). |
| 2 Original | 2.5–9.0 | `before_000…189` | Transport reads 00:00:06:08 total. |
| 3 Select | 9.0–12.0 | `rest_before`, `sel_08…14`, `sel_done`, `del_hover` | The connector band spans 2.72 s → the end time of the word being dragged over. |
| 4 Confirm | 12.0–13.3 | `dialog`, `dialog_hover` | Real dialog text. |
| 5 Ripple | 13.3–15.5 | `sel_done` → interpolation → `after_cut` | Interpolation disclosed above. |
| 6 Edited | 15.5–20.0 | `after_000…127` | Transport reads 00:00:04:06. |
| 7 Undo/Redo | 20.0–23.0 | `after_end`, `undo`, `redo_end` | Real keyboard shortcuts. |
| 8 End | 23.0–25.0 | `redo_end` + logo | `client/public/logo.svg` |

Tools fetched for this build: the `kokoro-onnx` pip package plus its model files from its GitHub release, the client's npm dependencies into an isolated copy, and `esbuild`/`vitest` in scratch folders. Nothing was installed into your repo.
