# Accuracy check against the code (27 Dec 2026)

| Claim | Where it is true |
|---|---|
| Separate from live Auto Detect | `CreatorCard.vue`: the automation slot sits above the live footer (Rec / Auto) and shares nothing with it |
| One dialog, configured per creator | `VodAutomation.vue`; `automations[creator.id]` |
| Download without detection; detection off by default | `detect = ref(false)`, `promptId: null` |
| Saved prompt chosen by the user | `getAllPrompts()`; the film picks "Gaming Stream Clip Detector" from `packages/shared-types/src/detectionPrompts.ts` |
| First 60 minutes by default; First / Last / Entire VOD | `minutes = 60`, `range = 'first'`, three `SelectItem`s |
| Entire VOD reveals auto-stop, on by default at 4 h, adjustable, can be turned off | `capped = true`, `hours = 4` |
| 8-hour VOD: 240 credits at 4 h, 360 at 6 h, 480 uncapped | `scanWindow()`; 240 and 480 are asserted in `vodAutomation.test.ts` |
| Full VOD downloads whatever the scan length | dialog copy; `startDownload` gets no range |
| Checks periodically | `due` is set to 15 minutes, polled every 5 s |
| Pause / Edit once enabled; "Monitoring · Kick · Up to 4 h" | `status` in `VodAutomation.vue`, captured from the component |
| App must stay open and the computer awake | the dialog's own notice; on-screen "While Clippster is running." |
| No publishing, no cloud claim | none shown |
| clippster.app | used across `client/` and `landing/` |

**Changed from the brief to match the code**
- There is no "funny moments" or "viral moments" saved prompt. The built-in "Gaming Stream Clip Detector" is used.
- With auto-stop off, the dialog reads "Maximum per VOD: No limit". The film's 480 is the cost for its 8-hour example.

**Simplified for film**
- Fields unfold with an animation; in the app they appear at once.
- Download and detection times are compressed.
- The filmstrip, scan timeline, four-step sequence and app icon are motion graphics, not app screens.
- The workspace timeline is zoomed in two steps, so its hour labels don't overlap.
- Creators, titles, scores and footage are fictional. The people are the 3D characters from `marketing/multicam-launch` (see its `licenses/`).
