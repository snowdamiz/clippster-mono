# Brag plan: Clippster VOD Automation

**What it is.** Per-creator automation in Clippster's Creator Profiles: it downloads a creator's newest completed VOD and, if you turn it on, runs AI clip detection with your own prompt and your own limit.
**Angle.** An 8-hour stream is the villain. It runs off the frame in the first two seconds and comes back twice: once to show exactly which hours cost credits, once to break apart into clips.
**Hook.** A filmstrip outruns the camera while a counter races to 08:00:00. "Another 8-hour stream?" / "Let's automate that."
**Flow shown.** Set up → choose channel → downloads → AI detection → limit → Enable automation → monitoring card → clips in the workspace.
**Tone.** Polished. The interface is the hero: one accent colour, no particles, no idle floating.
**Format.** 1920×1080, 60 fps, 39.0 s (the brief overrides Brag's 15–25 s and 30 fps).
**Look.** `client/src/styles/theme.css`: canvas #0a0c10, text #eef0f4, brand #38bdf8, AI #a78bfa. Inter for UI, Inter Display for titles.
**Audio.** Original score, 120 BPM, A minor (`scripts/score.py`). Real hits at 4.0, 20.0, 31.0 and 35.4 s. Kenney CC0 interface sounds on each click.
**Audio-reactive visuals.** Left out on purpose: the brief asks for no ornamental motion, so the edit is cut to the grid instead.
**Frame-0 poster.** Not baked in: the film opens on a real frame, and the thumbnail is a separate file.

| # | Time | On screen | Type |
|---|---|---|---|
| 1 | 0.0–4.0 | Filmstrip stretches, counter to 08:00:00, collapses to a line | Another 8-hour stream? / Let's automate that. |
| 2 | 4.0–7.5 | Line opens into Creator profiles; push to one card; **Set up** clicked | Introducing VOD Automation |
| 3 | 7.5–12.0 | Dialog: Twitch → Kick, "Download the latest VOD now", download card 0–100% | Never miss a VOD. / Automatic downloads. No detection credits required. |
| 4 | 12.0–17.0 | "Run AI clip detection" on, fields expand, prompt chosen, 60 credits | Automatically find the best moments. |
| 5 | 17.0–25.0 | First → Entire VOD, auto-stop 4 h; timeline: 480 → 240; 6 h; off; back to 4 h | Long streams. Controlled spending. / Set your own detection limits. |
| 6 | 25.0–31.0 | "Keep Clippster running", Enable automation, card shows Pause / Edit, window minimizes, four-step sequence | Runs in the background. / While Clippster is running. |
| 7 | 31.0–35.0 | Five moments lift out, become vertical clips, land in the real project workspace | Less searching. / More clipping. |
| 8 | 35.0–39.0 | Logo, held from 37.0 | VOD Automation / Available in Creator Profiles. / clippster.app |
