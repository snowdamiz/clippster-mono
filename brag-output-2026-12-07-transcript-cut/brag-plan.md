# /brag-slim plan: Clippster transcript cut

Skill: `/brag-lite` is not installed. The current lightweight equivalent is `/brag-slim`, from latent-spaces/brag @ `06379432`. Format: landscape 1920×1080, 30 fps, 25 s. Tone: `polished` (restrained, long holds, soft fades).

**Angle:** in a transcript you can tell which words are filler; on a waveform you can't. You delete words, and the take gets shorter.
**Hook (0–2.5 s):** "Cut the words. / The video follows." over the real editor.
**Highlights:** (1) the transcript highlight follows playback; (2) selecting words shows their exact time interval on the timeline; (3) the ripple delete. The edited take plays in sync, and undo/redo is shown as proof.
**Punchline:** "Edit the take by editing its transcript."
**Visual identity:** Clippster's own dark theme (`--canvas #0a0c10`, `--panel #0e1015`, `--brand #38bdf8`), Inter, the real `logo.svg`.
**Sound:** 120 BPM; every cut sits on the 0.5 s grid (2.5, 9.0, 15.5, 20.0, 23.0). An A-minor pad and plucks duck to about −42 dBFS under speech. Speech sits at about −21 dBFS RMS. Soft band-passed clicks mark the presses. A low A plus an air whoosh marks the ripple.

**Fictional sentence:** "The final round came down to one shot, and honestly I was sort of panicking, and I hit it."
**Expendable phrase:** "and honestly I was sort of panicking," (words 8–14, 2.716–4.773 s).
**Result:** "The final round came down to one shot, and I hit it." (6.3 s → 4.227 s).

| # | Time | Scene |
|---|---|---|
| 1 | 0.0–2.5 | Hook title over the editor, pulling back to full frame |
| 2 | 2.5–9.0 | Original take, 6.3 s, transcript following |
| 3 | 9.0–12.0 | Drag-select the 7 words; connector to the timeline interval; move to Delete |
| 4 | 12.0–13.3 | Real "Delete transcript words" dialog → Delete |
| 5 | 13.3–15.5 | Ripple: interval removed, later footage closes the gap, timeline re-fits |
| 6 | 15.5–20.0 | Edited take, 4.2 s, in sync |
| 7 | 20.0–23.0 | Ctrl+Z restores the section → Ctrl+Shift+Z keeps the cut |
| 8 | 23.0–25.0 | End card over the cleaner edit |

Not claimed: automatic filler or silence removal (neither is shown or verified). Spelling correction is also not shown. In the app, double-clicking a word and retyping it runs `UpdateTranscriptWordCommand`, which changes only the text and never touches audio or the timeline.
