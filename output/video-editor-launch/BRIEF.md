/brag --full --duration 42 --format landscape --tone polished --voice --title "Clippster Video Editor"

# Clippster Video Editor · Cut the sentence. Hear the difference.

Exact runtime is 42 seconds at 30 fps, 1,260 frames. This is one standalone video.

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

Let the audience hear an edit they can see. One phrase in a real spoken take will disappear from the transcript, the timeline and the audio. Then build a finished piece around that cut using tracks, subtitles and two export formats. The recurring motion is a vertical playhead. It passes through the selected words, closes a gap in the filmstrip, lands on a subtitle, then divides a landscape master and a vertical cut. Use purposeful silence to make the result obvious.

**Local feature paths**
- client\src\pages\VideoEditor.vue, client\src\components\video-editor\VideoEditorProjectDialog.vue and client\src\pages\OpenCutEditor.vue — /video-editor opens projects and /editor loads a project by ID.
- client\src\editor\bridge\project-loader.ts and client\src\editor\components\EditorLayout.vue.
- Under client\src\editor\components\panels\assets\ inspect UploadMediaView.vue, TranscriptView.vue, CaptionsView.vue, TextView.vue and TransitionsView.vue.
- Under client\src\editor\components\ inspect preview\PreviewPanel.vue, timeline\Timeline.vue, timeline\TimelineToolbar.vue, timeline\TimelineElement.vue, EditorHeader.vue, ExportButton.vue and export\ExportResult.vue.
- client\src\editor\lib\export-framing.ts and client\src\editor\composables\useExportDialog.ts.

**Local demo material**
C:\Users\brand\Documents\Dev\clippster-mono\brag-output-2026-12-07-transcript-cut

Use work\final-round.mp4 and fixture.json for the underlying original fictional take. Inspect work\film-harness and scene-evidence.md for capture guidance. The transcript is a timed fixture. Verify the current Delete behavior before promising a ripple edit. Do not run old patch scripts. For framing guidance inspect brag-output-2026-12-07-export-formats\scene-evidence.md and its exports\variants-report.json. Use the same final-round footage in both ratios instead of cutting to unrelated older exports.

The featured product is the hands-on Video Editor. Keep AI Video Editor pricing, chat and build controls out of this film. No promise of automatic subject tracking, automatic filler removal, unlimited captions or universal plan access. Use original source dialogue only in its assigned windows. The narrator should sound different from the demo speaker.

## Film and spoken script

**00–03 · The cut**
Start on the peak of the take. A short burst of the target animation lands on a frame. The words “I was sort of panicking” sit inside a highlighted transcript range. Pull out enough to see its matching waveform.
VO “Hear what one cut can do.”

**03–07 · Set up the take**
Move from Video Editor → New project → New video project → Create project, naming it “Final Round”. Show the real media import and populated main track with waveform. Introduce the actual editor layout before cropping into the transcript.
VO “Bring the take into Clippster Video Editor.”

**07–14 · Before**
Let the project play, full audio, at normal speed. Follow the actual words in the transcript and playhead together. Keep the shot steady. Give the video space to breathe and duck the score. No narrator here.
Demo audio “The final round came down to one shot, and honestly I was sort of panicking, and I hit it.”

**14–20 · Delete the hesitation**
Drag across “and honestly I was sort of panicking” only. Preserve the following “and I hit it.” Hold on the selected time range and click Delete. Confirm in the real dialog if shown. Cut to the filmstrip and waveform closing the gap. Use a precise, quiet edit sound.
VO “Select the words you want to lose. Delete them, and the timeline closes up.”

**20–25 · After**
Play the edited range without narration or overlays competing for attention. Let the audience hear the clean join. If the actual rendered phrase runs shorter than the window, hold on the hit and let its sound decay.
Demo audio “The final round came down to one shot, and I hit it.”

**25–31 · Finish the sequence**
Pull the playhead across two additional visible tracks. Use Text to place a short “FINAL ROUND” title. In the captions panel choose a legible style and use Add subtitles if timed words exist, otherwise the current Generate subtitles flow with a local fixture. Show the styled result tracking speech. Use the edited transcript so the removed words never return. Leave UI captions and video subtitles in distinct regions.
VO “Layer in a title, style the subtitles, and play it back.”

**31–38 · Frame both versions**
Show Export video → Choose formats. Keep the original 16:9 and add 9:16. On Portrait framing select Manual and set the crop to keep the target in frame. Time-cut through MP4 export, then reveal the matching landscape and portrait videos playing in sync. Keep text inside the visible crop. The Auto tile is marked Soon in the audited build.
VO “Frame the action for vertical, then export both versions from the same edit.”

**38–42 · Close**
Both playheads converge into the icon. Keep the wordmark and “Video Editor” readable for four seconds. Closing line “One edit. Two formats.”
VO “One edit. Two formats. Clippster Video Editor.”

## Feature acceptance

Check the take’s waveform and the word boundaries against the actual source. Measure the before and after durations and verify that sound, video and displayed words agree. The cut must be audible, with no doubled “and”, clipped consonants or narration over either example. Confirm the edit through playback. Validate both framing previews. If the shipped ripple delete fails on this fixture, use a real split, remove and close-gap workflow instead and update all related VO and on-screen copy. Report that substitution. Include a still of the final multitrack timeline and the framing comparison in QA.

## Required finish

Render a 1920×1080, 30 fps landscape MP4, H.264 yuv420p, with AAC stereo at 48 kHz. The exact runtime and frame count are specified above. Run npx hyperframes check in the composition folder. Fix all errors and review every warning. Use the strongest feature frame for brag.jpg and frame zero without adding runtime. Inspect the final encode with ffprobe. Watch it at normal speed with sound, then muted. Inspect the first and last frames of every transition at full resolution. Check duration, speech sync, demo continuity, readable text, dark contrast, false clicks, frozen footage, unintended black frames and caption collisions. Correct issues and rerender. Be explicit about any check that could not be performed.

Deliver brag.mp4, brag.jpg, storyboard.jpg, captions.srt, brag-plan.md, composition-brief.md, the editable composition and assets, separate narration and audio stems, share-copy.txt and QA-report.md. The report should give timecodes and evidence for each demonstrated feature, actual runtime, frame count, mix measurements, demo fixtures, any simulated steps and outstanding limitations. Return the absolute Windows paths to the master, poster, editable composition and QA report. Leave the original project untouched.
