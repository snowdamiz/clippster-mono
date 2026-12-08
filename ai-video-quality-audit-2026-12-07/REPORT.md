# AI Video Editor — output quality audit (2026-12-07)

**Question:** can Clippster's AI video creator/editor make videos as good as the hand-made 16 s Season 3 teaser (`brag-output-2026-12-07-163522/evidence/app-export-season-3-premiere-teaser.mp4`)?

**No code was changed.** Everything ran on copies in a cloud workspace. See "Repo footprint" at the end.

## Verdict

**Probably yes on design quality, but not yet reliably.**

- **Trial A** used the exact production prompt, tool schemas and limits, with the real client tools. Its title, callout and end card are on par with the reference: same plan and media, 7 of 40 turns, final `check` 0 errors.
- **It shipped 0.53 s of washed-out frames (8.00–8.53 s)** that the self-check loop missed. The reference has none.
- **Robustness is uneven.** Footage choice inside a long, mostly idle VOD worked. A vertical clip in a 16:9 video can't be presented. A typed but unsent description is lost on "Just build it".

**Confidence: medium-low.** This was an emulation, not a production run, and it leans optimistic (the emulator also wrote the reference). A real run in the app is needed; the protocol below costs about 30 credits.

## What was tested

| Test | Result |
|---|---|
| Static review: server agent, planner, prompts, 103 skill files; client agent, director, compiler, runtime, analysis | 6 gaps found |
| `vitest` client `src/ai-video` | 54/54 pass |
| Hyperframes sidecar `node --test` (protocol, render-snapshot, page-capture) | 7/7 pass. Face/audio scoring tests not run: they need MediaPipe model files, which don't affect output quality. |
| Server `mix test` (7 video test files) | Not run: no Elixir in the workspace, and I didn't install it system-wide |
| **Trial A**: Season 3, motion graphics full, same approved plan as the reference, 16:9 | Comparable design; one 0.53 s washout; 7 turns |
| **Trial B**: same media, light, "Just build it" (no planning chat) | Clean montage, `check` passed first time; generic copy (no date reached the agent); 3 turns |
| **Trial C**: 150 s 16:9 VOD (about 85% "waiting for players" dead air, two 8 s action bursts) plus a 7 s vertical clip, full | Used only the action windows. Vertical clip unusable in 16:9, so dropped. 4 turns |
| Real `check` on all outputs, per-frame luma scan, side-by-side stills, 2×2 MP4 | See Evidence |

## Evidence (in this folder)

- `compare/side-by-side-2x2.mp4`, `compare/contact-sheet-all.jpg`, `compare/ref-vs-trialA.png`.
- `renders/trial{A,B,C}*.mp4`: rendered by the real export path (`exportFiles`, sidecar `render`, `@hyperframes/producer` 0.8.174). Each is 480 frames, 16.0 s, no render warnings.
- `trials/<A|B|C>/`:
  - `model-input.md`: exact system prompt, session context and brief, built as `VideoAgent.initial_messages` does (canonical JSON).
  - `transcript.jsonl`: every tool call with the real tool result.
  - `stills-sheet.jpg`: every still the model saw (768 px, as production encodes them).
  - `document.json` and `files/`: the final edit and compositions.
- `checks/`: Hyperframes `check` JSON per workspace, plus `frame-scan.json`.

**Check results** (final state):

| | Lint | Runtime | Layout | Contrast | Passed |
|---|---|---|---|---|---|
| Reference | 1 error (letterSpacing tween) | skipped | skipped | skipped | no |
| Reference without that tween | 0 | 0 | 0 | 2 warnings | yes |
| Trial A | 0 | 0 | 0 | 3 warnings | yes |
| Trial B | 0 | 0 | 0 | 0 | yes |
| Trial C | 0 | 0 | 0 | 3 warnings | yes |

**Frame scan.** It flags runs of 4 or more frames with mean luma over 150 and low variance. Only trial A is flagged, at 8.00–8.53 s. The black frames found are intended "dip" transitions.

**Plan fidelity and readability (trial A):**
- Shot starts match the plan exactly: 0, 2.5, 5.5, 8, 10 and 12.5 s.
- Every line holds at least 0.3 s per word once settled ("SEASON 3" ≈0.9 s, "New tracks." 1.3 s, "New bosses." 0.84 s, "Friday · 7 PM" 2.5 s).
- Music and beat sync were not exercised.

**What already works (no action needed):**
- The system prompt is strong (plan fidelity, readability, grounded words, editable variables, composition contract), backed by a large skill library.
- Turn budget was ample (3–7 of 40 used), and no turn came near the 16k-token output cap (largest was about 3k).
- The fonts covered the design.
- Real `check` caught genuine bugs (text overlap, a GSAP tween tail). The stills loop caught ghost text showing at t=0.
- Footage choice followed the labels well. Failed runs are refunded.

## Gaps, ranked by impact (only where the evidence shows one)

1. **A visible defect can ship past the self-check (high).**
   - What happened: trial A's callout scene was grey-white for 0.53 s. A `gsap.fromTo` on a flash layer shows its start state (opacity 0.6) from frame 0 until the tween starts. The same bug class also hit the title (ghost text visible at t=0), caught only because a still happened to be taken at 0.0 s.
   - Why it slipped through: `check` samples 9 times and judges text contrast, not whole frames. The prompt asks for stills "once settled", which skips the first half-second of a scene.
   - Code: `system.md:165` ("Use `gsap.fromTo` for entrances"). `immediateRender` is explained only in on-demand skills (`skills/hyperframes-animation/adapters/gsap.md`, `rules/multi-cursor-choreography.md:131`). `tools.ts:251-263` shows only Hyperframes findings.
   - Recommendations:
     - (a) Add one composition rule: a `fromTo` shows its from-state from frame 0, so use `immediateRender: false` or start hidden in CSS for anything that appears mid-scene.
     - (b) Append a cheap per-frame luma/flatness scan to the `check` tool result. It takes under 2 s per 16 s video and caught this defect.
     - (c) In the Check step, also ask for a still about 0.2 s after each scene starts.
2. **Vertical footage has no good layout in a landscape video (high for streamers).**
   - Code: `compile.ts:375` (`object-fit: cover`), `validate.ts:180` (zoom must be at least 1), `system.md:115` (compositions can only reference photos). In trial C the vertical clip was cropped to an illegible band and dropped.
   - Recommendation: add a footage fit option (`cover` | `contain-blur`), or allow video `media:` references in compositions. Document it in `system.md`.
3. **"Just build it" silently drops a typed but unsent description (medium-high, UX).**
   - Code: `useAIVideoProject.ts:635-640` (`buildRequest` ignores `planDraft`), `VideoChatPanel.vue:205`. Trial B shows the result: a generic video.
   - Recommendation: when the draft isn't empty, send it as a planning message first or include it in the request. At minimum, disable the button while there's unsent text.
4. **The snapshot-round cap forces unverified final fixes (medium).**
   - What happened: `system.md:181` allows at most two snapshot rounds. Trial A's round-2 fix (grid perspective) caused a regression that had to be fixed without seeing it.
   - Recommendation: allow one extra confirming still of anything changed after the last round. The turn budget is far from the limit.
5. **A lint error hides layout and contrast results (low-medium).**
   - Code: Hyperframes `check-*.js:1190` skips the browser stage when lint has errors. `tools.ts` doesn't tell the model.
   - Recommendation: when `browserSkipped` is true, say "layout/contrast not checked; fix lint and check again". The reference itself fails on such a lint error.
6. **Minor (low):**
   - Research tools are attached to every run (`video_agent.ex:342,796`), but the prompt says to research only with the playbook.
   - The validator doesn't flag reused source ranges; trial C reused 0.5 s.

## How this differs from production

- **Model:** the emulator is the same family as `anthropic/claude-opus-5.5`. Production runs it via OpenRouter at reasoning effort medium, 16k max tokens per turn, default sampling. The emulator wasn't bound by effort or wall-clock time.
- **Bias:** the emulator wrote the reference and knew the media. The trial compositions were written fresh, but this still biases results upward.
- **Labels:** Gemini 3.7 Flash labels were replaced by labels written in the same schema from frames. Native `measure_video` was replaced by a 4 s grid with approximate motion and brightness values.
- **Plan:** trial A used the hand-written plan, not one from `VideoPlanner`. Planner quality was not tested.
- **Server-side behaviour not exercised:** caching, retries, server `read_skill` (the same files were read directly; each read counted as a turn), turn accounting and the final-turn nudge, playbook, credits.
- **Runtime:** Tauri was replaced by a staging bridge that calls the real sidecar `workspace`/`server`/`cli`/`render` modules, plus system Chrome. `encode_image_for_ai` was replaced by ffmpeg at the same 768 px.
- **Not exercised:** music and beat sync, example mode, chat revisions, speech, the playbook.

## Real production test (desktop app)

Media is in `production-test/media/`: original, fictional footage.

**Run 1 (10 credits):**
1. New project → **My media**. Upload `night-race.mp4`, `boss-arena.mp4`, `photo-finish.mp4` and `season-3-key-art.png`. Motion graphics: **Yes, animated scenes and graphics**. No example, no song.
2. In the chat, send: `Hype teaser for my Season 3 stream premiere. Fast and neon, about 15 seconds. Use my race, boss fight and photo finish clips, and end on the key art with "Friday 7 PM".`
3. Screenshot the plan card and compare it with the plan in `trials/A-full/model-input.md`. This tests the planner.
4. Press **Build this video**. Note the wall time, whether it finished, and the final message.
5. Export 16:9. Score it with the rubric below and run the frame scan:
   ```
   ffmpeg -i out.mp4 -vf scale=96:54,format=gray -f rawvideo - | python3 -c "import sys,numpy as n;f=n.frombuffer(sys.stdin.buffer.read(),n.uint8).reshape(-1,54,96);m=f.mean((1,2));print([round(i/30,2) for i in n.where(m>150)[0]])"
   ```

**Run 2 (10 credits):** same files, Light. Type the brief but press **Just build it** without sending (this should reproduce gap 3). Then repeat with the brief sent first.

**Run 3 (10 credits):** upload `stream-vod.mp4` and `reel-vertical.mp4`, Full, and send `Make a 15-second highlight of the race and the boss fight.` Check which VOD parts it used and how the vertical clip looks.

**Optional (5 credits):** "Make the intro faster" as a chat revision.

**Total: about 30–35 credits.**

## Scoring rubric (0–3 each, 24 max)

| Criterion | 0 | 3 |
|---|---|---|
| Brief and plan fidelity | wrong order, lengths or words | exact |
| Readability | lines too fast, clipped or low contrast | at least 0.3 s per word, settled, comfortable size |
| Design craft | template-looking | one polished visual system |
| Motion quality | jumps or frozen stretches | purposeful, nothing frozen |
| Footage choice | dead air, soft or duplicate ranges | best moments, no reuse |
| Technical cleanliness | washouts, flashes, overflow, check errors | `check` and frame scan clean |
| Tone and brand | mismatched | consistent with the request |
| Editability | copy hard-coded | every line an editable variable or overlay |

**Scores (emulation; reviewer not independent):**

| | Fidelity | Read | Craft | Motion | Footage | Tech | Tone | Edit | Total |
|---|---|---|---|---|---|---|---|---|---|
| Reference | 3 | 3 | 3 | 3 | 3 | 2 (lint error) | 3 | 2 (fields not named `text`) | 22 |
| Trial A | 3 | 3 | 3 | 2 | 3 | 1 (washout) | 3 | 3 | 21 |
| Trial B | 1 (no user words reached it) | 3 | 2 | 2 | 3 | 3 | 3 | 3 | 20 |
| Trial C | 2 | 3 | 2 | 2 | 3 (vertical dropped) | 3 | 3 | 3 | 21 |

## Repo footprint

- **Created:** this folder.
- **Under `tmp/`:** read-only copies packed into `tmp/brag-ai-video-work/` (`server-ai.tgz`, `tests.tgz`, `servertests.tgz`), and an empty `tmp/audit-src/` folder made by mistake (deletion is disabled for this session; safe to delete).
- **Nothing** under `client/`, `server/` or elsewhere was modified.

## Reproducing

`harness/` contains:
- `trial.ts`/`trial.html`: build the real `AgentTools` in the browser.
- `driver.py`/`send.py`: relay one model turn at a time.
- `build_prompt.py`: rebuilds the exact model input.
- `bridge.mjs`: staging bridge with the real sidecar `lint`/`check`/`snapshot`/`render`.
- `trial*-config.json`: media and labels.

It also needs the staging setup in `brag-output-2026-12-07-163522/evidence/staging-harness.zip`.
