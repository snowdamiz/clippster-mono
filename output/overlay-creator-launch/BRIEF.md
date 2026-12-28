# Clippster Overlay Creator launch film

/brag --full --duration 40 --format landscape --tone polished --voice --title "Clippster Overlay Creator"

Make the finished motion graphics film. Run the full Brag workflow through a verified final render. The audience is streamers, podcasters and people who record screen demos. The story follows one creator, @NOVA, taking one design from an editable canvas to a recorded show and an OBS scene collection. The audience should see the result in the first two seconds and understand both destinations by the end.

## Working files

Project root on this Windows machine
C:\Users\brand\Documents\Dev\clippster-mono

Use the working tree, including local files absent from Git history. Read the installed Brag skill and its references. Upstream documentation is at https://github.com/latent-spaces/brag/tree/main/skills/brag. Use a fresh timestamped brag-output-YYYY-MM-DD-HHmmss directory in the project root. Keep all new compositions, demo fixtures, scripts and renders there. Leave application code, real accounts, OBS profiles, previous films and source media intact. No publishing, streaming, production API calls or real customer records.

Verified media folder
C:\Users\brand\.codex\visualizations\2026\12\27\01a2b9cd-1f47-7871-8ec0-15e874781ec1\v4

- Silk-OBS.zip is the actual export tested in OBS Studio 31.1.1 on Windows. Extract a copy into your output folder. “Silk Final” in the media folder is already extracted. Inspect manifest.json, OBS Setup.txt and OBS Scene Collection.json.
- Use 01-Live layout.webm, 04-Lower thirds.webm, 05-Split view.webm and 06-Starting soon.webm from that pack for moving footage. The other scenes are Solo, Q&A, Be right back, Ending and Offline. The pack contains nine WebMs and nine matching PNGs. Only the animated export includes WebMs.
- pack-dialog.png and progress.png are real export UI references. Crop out any test harness. The Animated subfolder has Silk.webm, Hanami.webm, Meridian.webm, Isobar.webm and Split-Time.webm for visual reference. Match each to the current renderer before using it. Skip old mockups and earlier ZIP prototypes in this folder.
- For Clippster brand continuity, look at brag-output-2026-12-07-studio-record\brag.mp4 and brag-output-2026-12-07-image-editor-film\brag.mp4 under the project root. The current source wins for every control and label. The earlier Studio film predates the Stream overlays panel.
- If the media folder is inaccessible, use the local editor and renderer below to recreate the assets and export a real pack. Never substitute a still for a moving scene.

## Product audit before animating

Open these paths relative to the project root. Build a short source-to-shot checklist in the plan. Use the real Vue components and renderer in a local demo harness with fictional data or capture the app with a demo project. For motion close-ups, extract the actual UI fragments and preserve spacing, hierarchy and typography. Avoid producing a generic dashboard.

- client\src\config\navigation.ts and client\src\router\index.ts — Overlay Creator is immediately above Recording Studio. Routes are /overlay-creator and /overlay-creator/edit/:id.
- client\src\overlay\Projects.vue and Editor.vue — existing projects, name-only creation, starter choices, gallery, layer controls, timeline, version previews, Studio handoff and export dialog.
- client\src\overlay\kits.js, render.js and assistant.js — actual layouts, motion, editable properties and conversational draft handling. Follow the real draft schema. AI can start fresh or refine the current scene in a manual or AI-assisted project. A proposal is previewed before Apply revision. Discard and Restore are available.
- client\src\overlay\library.js, StudioOverlay.vue and studio.js — saved projects and personal kits, scene selection, Camera and Screen mapping.
- client\src\pages\StudioRecordingSession.vue, client\src\components\studio\StudioPreview.vue and client\src\composables\studio\useStudioCanvasRecorder.ts — actual recording interface and recorded composition.
- client\src\overlay\export.js, webm.js and obsPack.js — full ZIP, individual files, alpha and looping. The sample uses 1920×1080, 30 fps, ten-second WebM loops.
- client\src\utils\aiVideoAccess.ts, server\lib\clippster_server\ai\editor_access.ex and server\lib\clippster_server_web\controllers\overlay_controller.ex — Creator entitlement. The AI panel reads “Creator plan” and “Included · No credits”. Scope the claim to Overlay Creator, including its AI design and revisions. Avoid a price, unlimited-use claims or promises about other AI products.
- client\src\components\AppBrand.vue, client\public\logo-titlebar.svg and client\public\logo.svg — authentic Clippster icon and wordmark. Use the app’s own dark surfaces, type and cyan accents.

## Creative direction

The recurring visual is the border around a video feed. It starts as a finished frame, becomes an editable selection, then becomes the frame in Studio and OBS. Use the same @NOVA identity and matching art direction throughout. Animation should be visible behind the action at actual speed. Use clean typography, precise masks, eased movement, purposeful cursor choreography and crisp detail. Give the artwork room to breathe. Avoid generic neon treatments, random 3D tilts, floating feature cards, stock laptop mockups, long logo intros and static screenshot pans.

Use a fictional presenter and an original moving screen demo. Keep content legible inside each opening. Preserve true WebM transparency over the feeds. If necessary, decode via FFmpeg with libvpx-vp9 before the input and composite in RGBA. Never key out black. Use the matching PNG to check the alpha edges. If a design changes, carry the change through the later footage or render the updated scenes from the same project.

## Locked 40-second storyboard and narration

0–3 s · The payoff
Start on a poster-worthy, full-bleed Silk split view, with a presenter and screen in motion. Within two seconds, peel back the finished frame to reveal the same artwork selected in Overlay Creator. Hold a concise title, “Clippster Overlay Creator”.
VO “Give your show a look of its own.”

3–8 s · Pick a starting point
Push through the sidebar into projects. Use New project, enter “Silk” and confirm Create project. Only the project name goes in the dialog. Reveal Blank, Create with AI and Design kits inside the project. Enter Design kits. Show actual contrasting styles in one moving gallery, including a gaming design, an editorial or holiday design, and the Animated category. Land on Silk. Show “25 design kits · 5 animated”. The five are included in the 25.
VO “Start from scratch, describe it to AI, or choose from twenty-five kits.”

8–13 s · Make it yours
Set the channel handle to @NOVA. Click a text layer and visibly drag a corner handle. Match-cut a border adjustment into the animated preview. Show the selected layer and a keyframe or two along the timeline. Briefly show Save as kit and a saved design in My kits if legible. Let actual footage demonstrate customization.
VO “Resize the layers, change the colors, and save your own kit.”

13–19 s · Revise in conversation
Open Create with AI on the same manually edited project. Stage a short exchange with a visible result. Example user lines are “Make the borders mint.” and “Keep the labels white.” Use a safe local draft fixture that goes through composeDraft. Show the preview changing, then Apply revision and the updated canvas. Keep the current scene geometry consistent. Let “Creator plan” and “Included · No credits” read clearly. No fictional chat controls or fake instant generation timer.
VO “Ask AI for changes, preview the result, then apply the revision.”

19–27 s · Record inside Clippster
Select Split view and click Recording Studio. The editor saves changes and opens /studio/record/session with the overlay project and scene preselected. Track the canvas through the cut. In Stream overlays, briefly open the Overlay library selector so Projects and My kits are visible. Confirm Silk and Split view. Show Camera mapped to Webcam and Screen mapped to Guest, with a presenter and a moving demo fitted into those two openings. Show Start recording, elapsed time, then a clean playback excerpt with the artwork still moving. Keep recording indicators outside the saved video. No ZIP import on this route.
VO “Open it in Recording Studio. Your camera, screen, and animated overlay record together.”

27–36 s · Take it to OBS
Cut back to the saved editor project to show the second destination. Click Export pack, then Download entire pack (.zip) in Animated mode. Show real progress with a clear time cut. Reveal Silk.zip, extract it, and fan out a WebM, a PNG and OBS Scene Collection.json from the real archive. Keep the line “9 WebMs + 9 PNGs” specific to this example. In OBS show Scene Collection → Import, choose OBS Scene Collection.json, click Import, then select Silk from the Scene Collection menu. Switch from Starting soon to Live layout and show movement. If feeds are visible, establish them as separately added sources below the overlay. Prefer a local isolated OBS capture or a faithful, clearly staged close-up. Avoid implying automatic account, camera, chat or alert connections.
VO “Prefer OBS? Export the whole pack, unzip it, and import the scene collection. The animations loop automatically.”

36–40 s · End card
Resolve the moving border into the Clippster lockup. Hold the following copy for the full four seconds at phone-readable size, with no competing CTA or pricing.
“Overlay Creator”
“Included in the Creator subscription”
“AI generation and revisions use no credits”
VO “Overlay Creator is included with Creator. No credits required.”

## Sound, finishing and audit

Use Brag’s voice workflow. Aim for a confident, conversational read. Pronounce Clippster like “clip-ster”, OBS as three letters and AI as two. Time the voice to the picture and shorten connective words if needed. Keep the subscription claim audible and visible. Use an original instrumental bed or locally authorized audio with restrained clicks and transition sounds. Keep dialogue clear and the music under it. Ensure the story still works muted.

Finish the film, including the final MP4. Run the installed skill’s checks, including npx hyperframes check inside composition. Fix errors and rerender. Inspect the encoded file with ffprobe and watch the rendered result. Verify 1920×1080, 30 fps, 40 seconds, 1,200 frames, clear narration and no clipped text, frozen previews, cursor misses, checkerboards in finished output or blank frames. Check the real controls, kit count, AI preview and apply, recording playback, ZIP extraction, JSON import, scene switch, moving alpha edges and four-second subscription card. Keep private paths, desktop notifications and real user data off screen.

Deliver brag.mp4, brag.jpg, editable composition, brag-plan.md, composition brief, share-copy.txt and a concise QA note listing shot evidence, any simulated demo data and any unverified items. Use the strongest finished frame for the poster. Return the absolute local paths and a short summary. Do not stop at a script or storyboard.
