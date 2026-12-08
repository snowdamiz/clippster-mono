# Clippster: "Missed the moment? Go back." (24.5 s, 1920×1080, 30 fps)

No `/brag-lite` skill was installed, so this was made with the lightweight equivalent, `/brag-slim` from latent-spaces/brag.

**Angle:** a single manual DVR clip. A moment happens live on a Kick channel the viewer is already watching. Thirty-eight seconds later they drag the real seek bar back, replay the moment, click **Clip** at the playhead, trim it in the real clip selector, name it, and create it. The film ends on the actual extracted file playing.

**Hook:** the buzzer-beater happens live, then the caption "Missed the moment?" appears. The film then answers "Go back."
**Punchline:** the finished clip plays full frame, and the end line reads "Rewind and clip what Clippster has recorded."
**Tone:** polished and restrained. **Identity:** the repo's `styles/theme.css` tokens (canvas `#0a0c10`, brand `#38bdf8`, fg `#eef0f4`), Inter (`--font-sans`), lucide icons, and the wordmark from `client/public/logo.svg`.
**Music:** an original synthesized track at 120 BPM in A minor. Cuts and key actions land on the 0.5 s grid: hook swish 1.5, time skip 2.5, drag 3.5→4.5, replay swish 8.0, Clip 12.0, Create 18.0, clip card 20.5→21.0, final swish 23.5. The rewind cue is a reversed swell over the drag. Each real click gets a quiet tick in key.

## What the product actually does (verified in source, then reproduced)

| Question | Answer | Source |
|---|---|---|
| When does recording start? | When **Watch** connects. For Kick, `connectToKick` reuses an existing DVR session or calls `startKickRecording(…, 1)`, which spawns FFmpeg into a session folder. Closing the dialog leaves it running, so the user can come back and rewind. If a Rec/Auto session already exists, Watch still starts a *separate* viewer recording. | `useLivestreamViewer.ts` connectToKick (≈541–700); `LivestreamWatchDialog.vue` handleClose comment |
| Which buffer can you rewind? | Everything this viewer recorder has written since it started, and nothing earlier. The seek-bar duration is `totalRecordedDuration`, the recorded HLS duration. `-hls_list_size 0` keeps every segment, so there is no sliding window. | `LivestreamSeekBar.vue` props; `useLivestreamViewer.ts` startPlaybackSync (≈2451); `kick.rs` 830–832 |
| When is **Clip** enabled? | `totalRecordedDuration >= 180` **and** at least one segment. Before that the button is disabled with the tooltip "DVR buffer building… m:ss remaining". (`C` and PiP `Alt+C` are a separate 30 s quick clip that only needs 30 s recorded.) | `LivestreamWatchDialog.vue` 284–297, performQuickClip |
| What does the selector get? | `openClipModal` freezes the **180 s ending at the playhead** (not the live edge), re-bases segment times to 0, pauses the viewer and opens the selector. The selector says "Select a range from the last 3:00", defaults to the last 30 s, and its 30/60/90 presets end at the playhead. | `LivestreamWatchDialog.vue` openClipModal; `LivestreamClipSelector.vue` |
| Extraction | `extract_livestream_clip`: overlapping segments → concat (`-c copy`) → `-ss/-t` re-encode (hardware encoder, or libx264 `medium`/crf 20) → copy to `clips/<projectId>/<name>_<UTC stamp>.mp4` → thumbnail at the midpoint (`scale=320:-1`). | `clips/livestream_clip.rs` |
| Persistence | `createLivestreamClipProject` → project "Manual Clips - <channel> Live <date>", `INSERT INTO clips`, a manual detection session, `clip_versions` v1, then `UPDATE clips SET current_version_id`. | `LivestreamClipSelector.vue` handleCreateClip |
| Destination | The success state offers **Not now** / **Publish now**. **Not now** creates a project "Manual Clip - <name>", moves the clip row into it, and shows the toast *Clip Saved — "<name>" has been saved to Manual Clips*. **Publish now** opens `QuickPublishWizard`. The film shows **Not now**. | `LivestreamClipSelector.vue` handleClose / handlePublishNow |

## Storyboard

| # | Time | Screen (real component unless noted) | Action | Caption (film overlay) |
|---|---|---|---|---|
| 1 | 0.0–2.5 | `LivestreamWatchDialog`, at the live edge, controls auto-hidden | The half-court shot goes in live (recording 4:00 → 4:02.5; swish at 3:58.5) | Missed the moment? |
| 2 | 2.5–3.5 | Same, 38 s later (recording 4:41) | Cursor enters, controls appear, cursor goes to the playhead | 38 seconds later · Go back. |
| 3 | 3.5–4.5 | `LivestreamSeekBar` close-up | Real drag from 4:36 to **3:55.0** (rewind cue: ◀◀ pill + reverse swell, film-only). Seek is emitted on mouse-up. | Go back. |
| 4 | 4.5–12.0 | Viewer in DVR mode (red live-edge marker) | Replay: release 3:56.6, swish 3:58.5. Cursor moves to **Clip**. | Replay anything recorded since you hit Watch. / Clip at the playhead. |
| 5 | 12.0–14.0 | `LivestreamClipSelector` | Opens on the frozen window (playhead 4:02.5, window 1:02.5–4:02.5), default 2:30–3:00. The start handle is dragged to **2:52** (window 172.23 s). | The last 3:00 before the playhead. |
| 6 | 14.0–18.0 | Selector preview (real hls.js on the real VOD playlist) | Preview replays from 2:52. Name typed: *Half-court buzzer beater*. **Create clip** clicked after the swish. | Trim it. Name it. |
| 7 | 18.0–20.2 | Selector progress → success | Real progress messages from `livestream_clip.rs` (5→100 %). *Clip created*. | Cut from the recorded segments. |
| 8 | 20.2–21.0 | Viewer + real `Toast` | **Not now** → toast *Clip Saved … saved to Manual Clips*. A card of the clip grows out of the toast (film-only transition). | — |
| 9 | 21.0–24.5 | **The extracted MP4** from the isolated run | Plays from 1.27 s into the clip; swish at 23.5. Chip "Half-court buzzer beater · 0:07 · saved to Manual Clips", then end card. | Missed the moment? Go back. / Rewind and clip what Clippster has recorded. |

Poster `brag.jpg` is the settled end card at 23.93 s. It is also baked in as frame 0, replacing a frame rather than adding one, so the film is still 735 frames.

## Consistency kept on purpose
- **Times:** stream time = recording time. Playhead at Clip = 242.5002 s, so the window is [62.5002, 242.5002]. The selection is window [172.227, 180.000] → stream [234.727, 242.500], 7.77 s ("0:07"). The extracted file matches stream time at every sampled point (PSNR ≈ 51–54 dB at 0 offset, against ≈ 30 dB at ±0.1–0.5 s).
- **Buffer limit:** recording is at least 4:00 throughout, so Clip is legitimately enabled. The seek never goes before 0:00 of the recording, and the film never shows footage from before Watch.
- **Segment alignment:** the playhead was placed so the 3:00 window starts on a segment boundary, 0.0002 s past segment 15's start. This keeps the selector preview, the selected times and the extracted footage identical. With an arbitrary playhead, the shipped code shows an offset (see `scene-evidence.md`, finding 2). The film does not hide this: it avoids it and documents it.

## Left out deliberately
AI detection (manual story). Publishing (the film stops at the real **Not now** path; **Publish now** → `QuickPublishWizard` is mentioned, not shown). Any claim of recovering footage from before recording started.
