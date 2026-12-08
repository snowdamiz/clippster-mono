# Scene-to-source evidence & production notes

Source: `clippster-mono` at commit `a84cc52e` (2026-12-07). `git status` showed **no modifications** under `client/src` or `server/lib`, and none were made for this film. All work happened in a separate harness, kept in `work/harness/`.

## How the film was made (read this first)

- **No real image generation ran.** No server, API key, or credits were used. The two production pages, **`AIImageGenerator.vue`** and **`AIImageCreatorSession.vue`**, were mounted unmodified, together with all of their real child components (`CreateAIImageProjectDialog`, `AIImageCreatorHeader`, `ChatMessage`, `ChatComposer`, `ChatStatusCard`, `ChatTypingIndicator`, `ChatNotice`, `Button`, `EmptyState`, `Modal`, dropdown menu). The real composable **`useAIImageSession.ts`** also ran unmodified, so `readyToGenerate`, `readyToEdit`, `candidates`, `generatedImageUrl`, and the `generate()` and `revise()` sequencing are the shipped logic. Styling is the project's own `style.css` and `theme.css` (Tailwind v4), the Inter font, lucide icons, and `public/logo.svg` / `logo-titlebar.svg`.
- **Only the system boundaries were swapped**, using Vite aliases in `work/harness/vite.config.mjs`:
  - `@/services/aiImageApi` → `fixtures/aiImageApi.ts`. It has the same function names and response shapes. Each call is held open and answered by the film timeline. The responses mirror what `AIImageController` and `ImageComposer` would serialize.
  - `@/utils/aiImageExport` → a stub that records the call (it logged `saveImageLocally`) and writes nothing.
  - `vue-router`, `@/composables/useToast`, `@/stores/userPreferences`, and `@/services/aiThumbnailApi` → minimal stubs (navigation, toasts, 12-hour clock; the thumbnail path is unused).
- **Sample images are hand-built SVG renders** (`work/art/art.html` → `sample-night-{a,b,c}.png`, `sample-sunset-a.png`). They stand in for model output. They are not model output and are not claimed to be. The on-screen footnote says so.
- **Chat text is fixture copy.** The user lines are the brief and the revision. The assistant lines are written to match the server prompt contracts (`@discovery_prompt` / `@revise_prompt` JSON with `ready_to_generate`/`expanded_prompt` and `ready_to_edit`/`edit_prompt`).
- **Interactions are real DOM events** on the mounted components: input events into the real `<input>` and `<textarea>`, `.click()` on real buttons, and a keyboard Enter on the Export trigger. The harness ignored a synthetic pointerdown there, so Enter, which is the trigger's real keyboard path, was used instead. The on-screen cursor is a film overlay.
- **Time compression:** processing is compressed, and it is labelled on screen with "Sped up · creation usually takes 1–3 minutes" (the stage copy says "This usually takes 1–3 minutes"). The film makes no speed, price, or model claims of its own. The credit costs (4 / 2) appear only because they are the real UI strings (`imageGenerationPolicy.ts`).
- **Film-only graphics** (outside the app window): captions, the cursor and click ripples, the hook and end card, the brief→image phrase chips, the night→sunset wipe drawn over the real result `<img>`, the "Sped up" chip, and the footnote.
- **Determinism:** each frame is a pure function of time. Every CSS animation and transition is paused and seeked to (t − first seen). The event log of the run is in `work/fired.json`.

## Scene → source

| Scene (s) | UI shown | Source |
|---|---|---|
| 1 · 1.5–4.0 | Empty state "Create your first project", **New project** button | `client/src/pages/AIImageGenerator.vue` L7–12, L70–78 |
| | Dialog "New project", Image tile ("True image creation from a chat brief · 4 credits", selected by default), Project name, **Create** / "Creating…" | `components/ai-image/CreateAIImageProjectDialog.vue` L1–67, default `creatorMode = ref('image')` L99 |
| | Create → `createSession(name)` → push `/ai-image/session?session=…` (logged by the router stub) | `AIImageGenerator.vue` `confirmCreate` L191–206 → `useAIImageSession.createSession` → `POST /ai/image/sessions` |
| 2 · 4.0–8.5 | Rail header "True image creation · 4 credits", composer placeholder "Describe the image you want…", stage "Your image will appear here", status badge "Planning" | `pages/AIImageCreatorSession.vue` L33–40, L97–104, L177–182, `formatStatus` |
| | Send → optimistic user bubble + "Thinking…" | `useAIImageSession.sendMessage` (optimistic message, `isSending`) ; `AIImageCreatorSession.vue` L46 |
| | Assistant reply with `ready_to_generate: true` + `expanded_prompt` → **Create image · 4 credits** appears | `readyToGenerate` computed (`useAIImageSession.ts` L19–38); button L76–86; server `ImageComposer.persist_discovery_response` |
| 3 · 8.5–11.5 | Generation starts **only** from the Create image button: "Generating prompt — Locking in your production-ready image brief…", then "Creating image — Usually takes 1–3 minutes at high quality…" + stage spinner "Creating several high-quality variants…" | `generate()` → `prepareImagePrompt` → `generateImage` (`useAIImageSession.ts` L158–190); cards L49–68, stage L110–133; routes `POST …/prepare-prompt`, `POST …/generate` |
| 4 · 11.5–14.5 | Result `<img alt="AI generated result">`, variant strip (shown because `candidates.length > 1`; the server creates `@default_create_variants 3`, env-configurable 1–4), hint "Pick your favorite variant…", status "Ready", rail "Revisions · 2 credits each · chat is free" | `AIImageCreatorSession.vue` L134–176, L36–37; `ImageComposer.generate/4` (`n: variant_count`) |
| 5 · 14.5–21.0 | Composer "Describe changes to this image…", reply with `ready_to_edit` + `edit_prompt` → **Apply changes · 2 credits** → "Preparing edit" → "Improving image — Editing from your current image…" | `readyToEdit` (L40–49), `revise()` (L192–214); session L87–96, L49–68, L110–133; server `revise_chat`, `prepare_revision`, `trigger_revision` |
| | Revised image becomes the selected candidate; the earlier three stay in the strip (4 thumbnails) | `ImageComposer.edit/4`: `candidates: [candidate \| unselect_candidates(...)]`, `n: 1` |
| 6 · 21.0–23.6 | **Export ▾** → Export image / Save locally / Save workable file / Open in Image Editor → **Save locally** → "Saved to your Image library." | `components/ai-image/AIImageCreatorHeader.vue` L22–50; `onExportAction('save-local')` `AIImageCreatorSession.vue` L355–362; `ChatNotice` L69–73 |

## Observations from the real code (worth a look)

1. **"Apply changes · 2 credits" stays visible after a revision completes.** `readyToEdit` checks only that the last assistant message has `ready_to_edit` + `edit_prompt` and that the status is `generated`. Nothing clears that message after `trigger_revision`, and `clear_pending_action_prompt` runs only on the next `send_message`. The film shows this faithfully (scene 5–6). Clicking it again would re-run the same edit and charge again. You may want to gate it, for example by comparing against `composition.edit_prompt` or adding a consumed flag.
2. The create flow never shows a "Generating" status badge on the client during creation. The server sets `generating` inside the request, so the client only sees `discovery` → `generated`. The film keeps "Planning" until the result returns, because that is what the shipped client would display.

## Tools
Vite 6 + @vitejs/plugin-vue, Tailwind v4 (project config), Playwright-core driving the system Chrome, ffmpeg (libx264 CRF 18, AAC 192k, loudnorm −14 LUFS), Python/numpy for the soundtrack, and `@fontsource-variable/inter`. The production app loads Inter from Google Fonts, which the build box could not reach, so Inter was installed from npm. All were installed into a scratch copy, not into the project.

## Final file checks
`brag.mp4`: 1920×1080, 30 fps, 750 frames, 25.000 s, AAC 25.000 s, −14.0 LUFS integrated, −1.5 dBFS true peak. Frame 0 is the poster frame (t = 20.6 s). Frames pulled back from the encoded file at 0, 7.5, 13.9, 19.9, 22.1 and 24.5 s match the plan.
