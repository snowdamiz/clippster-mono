# Clippster custom detection prompts: film plan

**Angle:** "Tell it what you're looking for." Clippster's detectors look for viral moments by default. A custom prompt lets you describe your own kind of clip in plain words, save it once, and pick it by name when you detect clips in a recorded video.

**Skill:** `/brag-lite` isn't installed. I used the current lightweight equivalent from `latent-spaces/brag` (`skills/brag-slim/SKILL.md`, commit `0637943`, 15 Nov 2026). Your brief overrides two defaults: 25–30 s instead of 15–25 s, and a single feature focus.

**Format:** 1920×1080, 30 fps, **29.0 s** (870 frames), 120 BPM. One beat is 0.5 s, and every cut lands on a beat.

**Tone:** `polished` with `default` pacing. The type is restrained, the camera eases into the dialog, and the UI animates like the real thing.

**Visual identity:** Clippster's own `style.css`, `theme.css` and `tailwind-theme.css`, compiled with the project's Tailwind 4.1.16. Markup is mirrored from the real components with their class lists copied: `Prompts.vue`, `PromptDialog.vue`, `ClipDetectionConfirmDialog.vue`, `ui/modal`, `ui/field`, `ui/input`, `ui/textarea`, `ui/select`, `ui/button`, `ui/badge`, `ui/switch`, `ui/alert`, `ui/info-list`, `Toast.vue`, `LibraryProjectCard.vue`, `DashboardSidebar`/`SidebarNavigationItem` and `TitleBar`/`AppBrand`. Icons come from lucide 0.548 (the client's version), and the logos from `client/public`. Fonts are Inter and JetBrains Mono, as in `tailwind-theme.css`.

**Workflow shown:** recorded-video detection from the **Video library**, using the project-level `ClipDetectionConfirmDialog` with 2 segments. This is the only detection workflow in the film. Real-time detection (`RealtimeDetectionDialog`) is traced in the evidence but not filmed.

**Ending:** no detection run. Every detection path goes through the authenticated server and charges credits (`POST /clips/detect-chunked`), and there is no isolated or sandbox mode. The film ends on the configured dialog with **Detect clips** enabled, and doesn't press it or show any results.

## The fictional prompt

The same text is used in the film, in the persistence test and in the parser check (`work/prompt.json`).

- **Name:** `Practical Advice Finder` (23/100 characters)
- **Content (306 characters):**

```
Find moments where the speaker gives practical advice a viewer can use.

Clip when they:
- share a concrete tip someone can try today
- explain how something works, self-contained
- land on a clear takeaway

Skip hype, banter and reactions with no substance.
No clips under 20 seconds. Ideal 30-60 seconds.
```

The server reads this content as: minimum 20 s, no maximum (the 90 s default applies), ideal 30–60 s, and category `general`. The wording was chosen so that none of `DetectionContext.infer_category`'s substring triggers fire. For example, "better" contains "bet", which would route the prompt to gambling.

## Storyboard

| # | Time | Beat | On screen | Caption |
|---|---|---|---|---|
| 1 | 0.0–2.5 | Hook | Title type over the blurred Prompts page | Tell it what you're looking for. |
| 2 | 2.5–6.5 | System vs custom | **Prompts** page: 4 system cards, **System** lock badges ringed in turn; hovering a system card shows only Copy | Four system prompts ship read-only. |
| 3 | 6.5–8.0 | New prompt | Click **New prompt** → `New prompt` modal | Write your own. |
| 4 | 8.0–15.5 | Write it | Camera eases in; name typed (23/100), content typed line by line; the duration line is highlighted | Say what a good clip looks like. → Duration rules are read from it too. |
| 5 | 15.5–17.5 | Save | **Create prompt** → "Saving…" → toast "Prompt Created"; new card (no System badge) shows Edit/Delete on hover | Saved to your prompts. |
| 6 | 17.5–19.5 | Carry the name | The card's name lifts off as a chip; page changes to **Video library** | Then pick it when you detect clips. |
| 7 | 19.5–21.0 | Open detection | Hover project → ✦ **Detect clips** → `Detect clips` modal, Default Clip Detector preselected | (same) |
| 8 | 21.0–24.5 | Select by name | **Detection prompt** select opens; chip flies into **Practical Advice Finder**; it's checked and the trigger shows the name | Select it by name. |
| 9 | 24.5–26.5 | Real start action | Cursor rests on enabled **Detect clips**; never pressed | Its text goes out with the request. |
| 10 | 26.5–29.0 | Outro | Dim + title + logo | Tell it what you're looking for. |

**Sample states:** the 72-credit cost line and the "240 credits remaining" balance are illustrative values in the real format. Project names, thumbnails and the prompt itself are fictional. No detection result is shown.

## Sound

An original 120 BPM piece in D major, synthesised in Python:

- **Instruments:** soft electric-piano chords, a round sub bass, a light kick, rim and hats, and a pluck motif.
- **Effects:** key-clicks while typing, quantised to 16ths and kept quiet, plus soft whooshes on cuts and one airy chime on Create and on Select.
- **Structure:** filtered intro → groove from 2.5 s → lift at 20.5 s → resolve and ring-out at 26.5 s.
- **Mix:** soft-limited to −1.0 dBFS peak, −13.9 LUFS integrated.
