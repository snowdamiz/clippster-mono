# Clippster AI Image Creator — Image project brag film

**Angle:** a creator types one plain-language brief, Clippster locks a production prompt, creates the art, and then makes one targeted change without redrawing the subject. This covers the **Image** project type only. It does not show the Thumbnail workflow (`/ai-image/thumbnail`) or the manual Image Editor (`/design-studio/edit`). The editor appears only as a label in the real Export menu.

**Hook:** a 1.5 s flash of the finished promo art with the caption "Promo art from a chat brief". The film then shows how that art was made.

**Tone:** default. Punchy and clean, with soft transitions and one caption per beat. **Format:** 1920×1080, 30 fps, 25.0 s (750 frames). **Music:** an original 120 BPM track (beat = 0.5 s). Every scene boundary falls on the grid.

**Example (fictional):** the creator is "Emberfox", the project is named "Emberfox — Friday stream promo", and the artwork is a low-poly fox in a teal headset with the text "FRIDAY SPEEDRUNS" and "LIVE 8 PM". **Requested change:** "Make the background a warm sunset — coral and gold. Keep the fox and text exactly the same."

## Storyboard

| # | Time (s) | What's on screen (real UI unless noted) | Caption |
|---|---|---|---|
| 0 | 0.0–1.5 | Hook: the revised sample art (film graphic). Dips to black before the app appears. | Promo art from a **chat brief** |
| 1 | 1.5–4.0 | `AIImageGenerator` empty state → **New project** → `CreateAIImageProjectDialog` (Image tile selected by default) → name typed → **Create** → "Creating…" | Start an **Image project** |
| 2 | 4.0–8.5 | `AIImageCreatorSession`, status "Planning". The brief is typed into `ChatComposer` and sent. "Thinking…" typing indicator. The assistant reply comes back with `ready_to_generate`, and **Create image · 4 credits** appears. | Brief it in **plain words** |
| 3 | 8.5–11.5 | User clicks Create image. "Generating prompt" status card + stage ("Using your ready brief — no second rewrite…"). Then "Creating image" + spinner. A film chip reads **"Sped up · creation usually takes 1–3 minutes"**. | It locks the prompt, **then creates** |
| 4 | 11.5–14.5 | Result `<img>` in the stage plus the real variant strip (3 candidates, the server default), status "Ready", rail header "Revisions · 2 credits each · chat is free". Film chips link brief phrases to the art. | Every detail **from the brief** |
| 5 | 14.5–21.0 | Revision typed and sent → Thinking… → reply with `ready_to_edit` → **Apply changes · 2 credits** → "Preparing edit" → "Improving image" (sped up) → the revised candidate is prepended and selected. A film wipe goes from night to sunset, with chips: coral + gold sunset · fox unchanged · text unchanged. | Ask for **one change** → Edit prompt first, **then the edit** → Only the **background changed** |
| 6 | 21.0–23.6 | Header **Export ▾** menu (Export image / Save locally / Save workable file / Open in Image Editor) → **Save locally** → `ChatNotice` "Saved to your Image library." | Export when **it's right** |
| End | 23.6–25.0 | Clippster mark + wordmark, "AI Image Creator" | — |

A persistent footnote is shown from 11.7 s to 23.7 s and during the hook: *"Sample artwork · fixture images, not a live generation run"*.

## Sound
The track loops through Fmaj7 – Am7 – Cmaj7 – G6, one chord per bar. It has a pad, eighth-note plucks, sub bass, kick/snap/hat from 2.0 s, and soft whooshes on the cuts at 4.0, 8.5, 11.5, 14.5 and 21.0 s. It adds shimmers on the reveals at 11.5 and 19.5 s, on the save at 22.5 s, and on the end card at 24.0 s. It is mastered to −14 LUFS with a −1.5 dBTP peak.
