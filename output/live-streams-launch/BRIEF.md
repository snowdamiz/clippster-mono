/brag --full --duration 45 --format landscape --tone polished --voice --title "Clippster Live Streams"

# Clippster Live Streams · AI catches the play. You catch the reaction.

Exact runtime is 45 seconds at 30 fps, 1,350 frames. This is one standalone video.

## Production direction

Make a finished, narrated Clippster product launch film for creators. Run the full Brag workflow through the final encoded master. A plan alone is incomplete. Follow the installed /brag instructions and the explicit duration above. Use Hyperframes for composition and the skill’s Kokoro speech workflow. The upstream skill is https://github.com/latent-spaces/brag/tree/main/skills/brag.

**Local project root**
C:\Users\brand\Documents\Dev\clippster-mono

**Series reference**
C:\Users\brand\Documents\Dev\clippster-mono\brag-output-2026-12-28-141813

Watch that folder’s brag.mp4. Read brag-plan.md, composition-brief.md and QA-report.md. Match the Overlay Creator film’s voice, precision, scale, dark Clippster surfaces, settled reading time and polished sound. Give this film its own opening, visual device, edit rhythm and closing line. Keep all earlier films intact. Prior demos are useful for test assets and capture techniques. Use the current working tree, including local files outside Git history, for every UI state and capability.

**Brand files relative to the project root**
- client\src\config\navigation.ts and client\src\router\index.ts
- client\src\components\AppBrand.vue, client\public\logo-titlebar.svg and client\public\logo.svg
- client\src\styles\theme.css

Before composing, audit the implementation listed below, verify all prices and labels against the current build, and make a shot-to-source checklist. Establish what can run locally. Use a new, uniquely timestamped brag-output-YYYY-MM-DD-HHmmss folder in the project root. Put demo data, captures, scripts, composition and deliverables there. Use relative media paths in the finished composition. No product edits, database changes, real account data, real streams, paid calls, production jobs, publishing or uploads. Use obviously fictional subjects and locally authorized assets. Where a backend would be required, feed a clearly identified demo fixture through the current components and record the limitation in QA. Never present staged results as measured model performance or a verified production run.

Film real Vue components with their actual styles, icons, menu labels, cursor states and rendered output. An isolated Vite harness with a temporary in-memory project is appropriate. Inspect older harnesses before adapting them. Never apply old source patches. If the current app differs, adjust the shot and report the discrepancy. Keep all path strings, personal identifiers, desktop chrome, debug output and notifications out of the picture.

## Picture and voice

Direct this like a premium motion-design spot. Show a compelling finished frame inside two seconds. Use the recurring visual described below to motivate every transition. Follow actual cause and effect. Animate camera moves along the cursor path, settle before clicks and hold on results. Compose close-ups for a phone viewer with sharp text and safe margins. Use motion blur only in movement. Keep UI square to camera during reading. Avoid generic laptop mockups, spinning panels, decorative neon, wall-to-wall zooms, stock dashboards and sequences of still screenshots. Leave room for the viewer to look.

Narration is mandatory. Match the prior film's Kokoro voice af_heart if installed. Use the same female voice throughout the narration, with natural breaths and a confident, conversational delivery. Pronounce Clippster as “clip-ster” and AI as separate letters. Keep voice separate from demo dialogue. The VO lines below are the spoken script. Stage directions and labels are silent. Synthesize each line separately, measure duration, and edit the wording or timing if a line feels rushed. Do not speed the voice to force a fit. Preserve factual qualifiers and overall duration. Keep captions clear of targets. Write a timed captions.srt from the actual narration and spoken demo audio. Make the story understandable muted.

Use an original instrumental bed or locally authorized music, with restrained interface sounds. Ensure the score has space for consonants and the key demo sound. Duck it under speech and check the final mix by ear. Aim near −16 LUFS integrated and ≤ −1 dBTP. Do not reuse the previous film’s soundtrack. Deliver actual voice and sound in the MP4.

## Film concept

Two moments from one fictional stream deserve different cuts. AI flags the winning play. The creator notices the quiet reaction a few seconds later and clips it manually. Each path gets a complete beginning, action and result. Give both equal editorial weight. The repeating graphic is a single stream time ruler with two distinct ranges, violet for AI and cyan for the creator. Use that comparison as motion graphics outside the UI. Do not invent a two-lane feature in the app.

**Local feature paths**
- client\src\pages\LiveClip.vue, client\src\components\streams\StreamLinkInput.vue and client\src\components\streams\StreamerMonitorCard.vue — Live Streams, /live-clip, Track, Watch, Rec, Auto and activity messages.
- client\src\components\RealtimeDetectionDialog.vue and client\src\composables\useRealtimeClipDetection.ts — detection prompts, credit disclosure and results.
- client\src\components\LivestreamWatchDialog.vue, client\src\components\LivestreamSeekBar.vue and client\src\composables\useLivestreamViewer.ts — viewer recording, seeking and the Clip eligibility rule.
- client\src\components\LivestreamClipSelector.vue — range handles, presets, creation and save behavior.

**Local demo material**
C:\Users\brand\Documents\Dev\clippster-mono\brag-output-2026-12-07-liveclip-film
C:\Users\brand\Documents\Dev\clippster-mono\brag-output-2026-12-07-dvr-rewind

Inspect the first folder’s scene-evidence.md, work\harness\film\fixtures.ts, work\harness\film\LiveScreen.vue, work\harness\film\ProjectsScreen.vue and work\scripts\gen_media.py. The second folder’s brag-plan.md, scene-evidence.md and brag.mp4 demonstrate the DVR path. Use them as references. Generate a fresh, original fictional play and reaction locally, using a demo channel such as nova_plays. Keep the same character, game state, stream clock and score in both clips. Use a local fictional channel fixture for Kick or another verified supported source. No real channel connection, customer chat, streamer likeness or live publishing. Identify staged highlights as demo data. Never imply the AI tested or scored a real broadcaster.

**Accuracy constraints**

Track adds the channel. Rec records segments. Auto starts recording with detection after the settings step. Watch is the viewer path and its DVR needs recorded footage. Clicking Track alone does not start detection or create a rewind history. Keep Auto and Watch state separate even when showing the same stream. The checked dialog quotes one credit per minute of real-time AI detection. Recheck the rate locally. A score describes a model suggestion, never a promise of views. Skip generic “free”, “instant”, “unlimited rewind” and Creator-only claims.

## Film and spoken script

**00–04 · The double hook**
Open with an original high-stakes win followed by an unexpectedly quiet, funny reaction. Use one concise sound for the play and let the reaction breathe. For example, a tiny illustrated presenter stares at the scoreboard and silently lifts a mug. Match-cut the two beats to editorial time markers. Introduce “Clippster Live Streams”.
VO “There’s the winning play. And then there’s the reaction.”

**04–09 · Find the stream**
Show Live Streams → paste a fictional supported channel link → Track. Land on the actual live channel card. Keep Watch, Rec and Auto readable. Establish the presenter and the match in the thumbnail. Open Watch briefly to establish a viewer recording, then return to the card. Verify the recorder persists in the chosen demo flow.
VO “Track a channel in Clippster and open the live stream.”

**09–16 · Turn on detection**
Click Auto. In Real-time clip detection open Detection prompt and choose the current Default (Viral Moments) option or a verified saved gaming prompt. Hold the actual cost disclosure for at least two seconds and click Start detection. Let the real status change. Clearly signal elapsed stream time through clock jumps.
VO “Choose what AI should look for. Live detection uses one credit per minute.”

**16–22 · See the suggested clip**
After an explicit passage of time, show the real activity entry with a plausible fictional title, such as “One shot left”. Open the corresponding detected clip in the video project and play the winning moment. If a score appears, treat it as an estimate. No fake instant notification or claim of a guaranteed viral result.
VO “When AI flags a highlight, open the clip and see what it caught.”

**22–28 · The moment you noticed**
Return to Watch with over three minutes of actual viewer recording and available segments. Show the recorded duration and rewind the seek bar to just after the reaction. Replay the quiet moment. Show a small editorial label “Manual clipping”. Let the mug lift or other reaction land without narration over it.
VO “But that little look afterwards? You know your audience.”

**28–37 · Make the manual cut**
Click Clip. Show the real Create clip dialog. Its selectable window covers up to three recorded minutes ending at the playhead, so position the playhead AFTER the reaction. Name the clip “The reaction”. Reveal the 30s, 60s and 90s presets. Pick 30s, drag both range handles to isolate the reaction, and play the selected section. Keep the duration visibly changing. Click Create clip.
VO “Rewind what you’ve recorded. Set the start and end, preview the reaction, and create the clip.”

**37–41 · Two results**
Show Clip created. Choose Not now to follow the current save-to-Manual-Clips path. Let the save confirmation appear. Cut to a film-only comparison of the two playable excerpts with labels “AI detection” and “Manual clip”. No posting action.
VO “Save the reaction alongside the winning moment.”

**41–45 · Close**
The two marked ranges meet at the Clippster lockup. Hold “Live Streams” and “AI detection + manual clipping”. Both outcomes should remain visually identifiable.
VO “Let AI spot the play. You pick the rest.”

## Feature acceptance

Check the two excerpts are genuinely different moments. Verify the stream clock advances plausibly and time jumps are clear. The full Clip selector requires at least 180 seconds of viewer footage and an available segment in the inspected code. Keep the earlier button disabled when appropriate. Do not confuse the selector with the quick-clip shortcut. Never rewind earlier than the viewer recording. Ensure the manual interval contains the entire reaction and avoids replaying the win. Verify Auto exposes the cost, detection produces a reviewable result, and the manual clip is saved separately. If concurrent Auto and Watch cannot be demonstrated reliably, present them as two explicitly labeled passes on the same demo recording.

## Required finish

Render a 1920×1080, 30 fps landscape MP4, H.264 yuv420p, with AAC stereo at 48 kHz. The exact runtime and frame count are specified above. Run npx hyperframes check in the composition folder. Fix all errors and review every warning. Use the strongest feature frame for brag.jpg and frame zero without adding runtime. Inspect the final encode with ffprobe. Watch it at normal speed with sound, then muted. Inspect the first and last frames of every transition at full resolution. Check duration, speech sync, demo continuity, readable text, dark contrast, false clicks, frozen footage, unintended black frames and caption collisions. Correct issues and rerender. Be explicit about any check that could not be performed.

Deliver brag.mp4, brag.jpg, storyboard.jpg, captions.srt, brag-plan.md, composition-brief.md, the editable composition and assets, separate narration and audio stems, share-copy.txt and QA-report.md. The report should give timecodes and evidence for each demonstrated feature, actual runtime, frame count, mix measurements, demo fixtures, any simulated steps and outstanding limitations. Return the absolute Windows paths to the master, poster, editable composition and QA report. Leave the original project untouched.
