# Scene-to-source evidence: custom detection prompts

Paths are relative to `clippster-mono/`. I read the code on 7 Dec 2026 at `a84cc52e`, with the working tree unchanged. No production code, system prompt, database or server was modified, and no paid analysis was started. Everything in the film is fictional or a sample state: the prompt, the project names, the procedural thumbnails, the 72-credit cost line and the 240-credit balance.

## How a saved prompt reaches the detection request

1. **Create.** `PromptDialog.vue` → `handleSubmit` (l.314) → `createPrompt(name.trim(), content.trim())`.
2. **Persist.** `client/src/services/database/prompts.ts` `createPrompt` (l.6) inserts into the local SQLite `prompts` table (`id, name, content, user_id, created_at, updated_at`) with `user_id = getCurrentUserId()`. The schema is `src-tauri/migrations/001_initial_schema.sql`, plus `060_add_user_id_to_tables.sql`.
3. **List.** `getAllPrompts` (l.26) returns `WHERE user_id = ? OR user_id IS NULL` (l.44). Default Clip Detector comes first, then the other system prompts, then the user's own prompts, each group by name. Signed out, only system prompts are returned.
4. **Select.** `ClipDetectionConfirmDialog.vue` loads `getAllPrompts()` when it opens (l.506), preselects `Default Clip Detector` (l.511), and lists every prompt by `name` in the **Detection prompt** `Select` (l.21). `selectPrompt` stores the id, name and content. **Detect clips** is disabled until a prompt is selected and credits are sufficient (l.135).
5. **Emit.** `confirm()` (l.431) emits `selectedPromptContent` (l.481). It sends the prompt **content**, not its id.
6. **Send.** `pages/Projects.vue` `onProjectDetectClipsConfirmed` calls `detectClipsWithChunking(segment.id, promptContent, …)` for each segment (l.5190). The workspace path in `ProjectWorkspaceDialog.vue` does the same. `composables/useChunkedClipDetection.ts` appends it as the `prompt` form field (l.670, 909, …) and posts `/clips/detect-chunked` (l.718).
7. **Server.**
   - `router.ex` l.383 routes the request to `ClipsController.detect_chunked` (l.115), which requires `"prompt"`.
   - The prompt is passed as `user_prompt` to `SystemPrompt.get_with_detection_context` (l.534), which wraps it in `DetectionContext.build`, and to `OpenRouterAPI.generate_clips(…, user_prompt, …)` (l.793/904).
   - After validation, `apply_duration_and_shape_policy(…, user_prompt)` (l.655) uses `PromptRulesParser.parse_duration_rules` and `ClipValidation.apply_clip_shape_policy` to filter and sort clips.

**Not filmed.** In real-time detection (`RealtimeDetectionDialog.vue`), the selector lists the same prompts after a sentinel option, `Default (Viral Moments)` (l.15–18, `DEFAULT_PROMPT`, l.104). `confirm` emits `promptContent: selectedPrompt?.content || ''`, so the default sends empty content.

## System vs. user prompts

- **What counts as a system prompt.** System prompts are rows with `user_id IS NULL`, seeded on every launch by `App.vue` (l.557–560): Default Clip Detector, Gaming, Gambling, and Breaking News & Trending Viral. Each seeder deletes and reinserts its row, so system prompts are always reset to the shipped text.
- **How the UI treats them.** The UI decides "read-only" by **name**:
  - `Prompts.vue` `isDefaultPrompt` (l.53) shows the **System** lock badge (l.168) and hides Edit and Delete (l.180). Copy stays.
  - `PromptDialog.vue` `isSystemPrompt` (l.116) uses the same 4 names. It shows the "View system prompt" title, makes the inputs `readonly`/`disabled` (l.31, 52) and hides Create/Save.
- **Latent mismatch, not filmed.** `seedIrlPrompt` and `seedMusicPrompt` also insert `user_id IS NULL` rows, but they are not in the 4-name list. They aren't called at startup today. If they were, those two would look editable and deletable. Checking `user_id === null` instead of names would close this gap. I changed nothing.

## Required fields and constraints

- **Name.** Required. The `Input` has `maxlength="100"` and shows a live counter, e.g. `23/100` (l.28).
- **Content.** Required, with no length limit in the client or the schema.
- **Valid when** `name.trim()` and `content.trim()` are both non-empty (`isValid`, l.124). Both are trimmed before they are saved.
- **Database.** Both columns are `TEXT NOT NULL`. There is no uniqueness constraint on `name`.
- **Prompt format.** Free text. The JSON output format comes from the server system prompt, so the user prompt doesn't define it. The server parses this text in two ways:
  - **Duration rules** (`prompt_rules_parser.ex`): e.g. "no clips under N seconds", "minimum/at least N", "max N", "ideal A-B seconds". The default ideal range is 30–45 s, and `apply_clip_shape_policy` defaults to a minimum of 10 s and a maximum of 90 s.
  - **Category** (`detection_context.ex` `infer_category`, l.34): plain substring matches, e.g. `bet` → gambling, `ranked` → gaming, `trending` → breaking news (which adds a news context), `street` → IRL. The fictional prompt was worded to avoid these. "better" would have been misread as gambling.

## Verification

- **Persistence.** I bundled the **real** `services/database/prompts.ts` with esbuild against an in-memory `node:sqlite` database built from the two migrations above (`work/verify/`). `App.vue`'s four seeds ran, then `createPrompt` as user 42. Results (`work/verify/persistence-result.json`):
  - Round trip of name and content: ✓.
  - Content length 306.
  - Order: 4 system prompts, then **Practical Advice Finder**.
  - System badge on exactly those 4.
  - The dialog's default is Default Clip Detector.
  - The selected prompt's emitted content equals the saved content.
  - **Not visible** to user 43 or when signed out.
- **Server parse.** I ported the regexes in `prompt_rules_parser.ex` and the `infer_category` substring list to Python (`work/verify/rules_check.py`; Elixir isn't installed here). Result: `minimum 20`, `maximum null` (so the 90 s policy default applies), `ideal 30–60`, `category general`.
- **No detection run.** Every detection path is the authenticated, credit-charging `/clips/detect-chunked` or the real-time equivalent, and there is no sandbox. The film ends on the configured dialog, with **Detect clips** shown but not pressed, and shows no results.
- **Encoded file.**
  - `brag.mp4`: H.264 1920×1080 at 30 fps with **870 frames** (= 29.0 s × 30), plus AAC 48 kHz stereo, 29.0 s.
  - Audio: −13.9 LUFS integrated, −1.0 dBFS peak.
  - Frame 0 is the poster (13.8 s). Frames at 1.0, 9.0, 16.5, 22.8, 25.9 and 28.6 s were pulled from the encoded file and match the storyboard.
  - Captions were checked at full size: 34 px on screen, each held ≥1.7 s. The prompt text renders at about 18–19 px when the camera zooms in.

## Scene → source

| Scene | What's shown | Source |
|---|---|---|
| 1, 10 | Window chrome, logo | `TitleBar.vue`, `AppBrand.vue`, `public/logo.svg`, `public/logo-titlebar.svg` |
| All | Sidebar, inset panel | `DashboardLayout.vue`, `DashboardSidebar.vue`, `SidebarNavigationItem.vue`, `config/navigation.ts` (Browse/Library/Create/Manage; Prompts = `message-square`) |
| 2 | Prompt cards, System badge, Copy only | `pages/Prompts.vue` card markup and `isDefaultPrompt`. Previews and char counts are computed from the real `packages/shared-types/src/detectionPrompts.ts` |
| 3–4 | New prompt modal, Name counter, mono Content, template buttons, Cancel/Create | `PromptDialog.vue`, `ui/modal`, `ui/field`, `ui/input`, `ui/textarea`, `ui/button`, `ui/icon-tile` |
| 4 | Highlighted duration line | Film annotation; parsing in `prompt_rules_parser.ex` |
| 5 | "Saving…", toast "Prompt Created" / `"…" has been created successfully`, card with Edit/Delete | `PromptDialog.handleSubmit`, `Toast.vue` (bottom-right default), `Prompts.vue` |
| 6 | Name chip | Film motion, styled as `ui/badge` `brand` |
| 7 | Video library, card hover pill, ✦ Detect clips | `ProjectLibraryView.vue`, `LibraryProjectCard.vue`, `LibraryCardAction.vue` |
| 7–9 | Detect clips modal (2 segments, so no time-range picker), prompt Select, switches, cost box, Credit cost alert | `ClipDetectionConfirmDialog.vue` (`summaryRows`, `standardCredits` = ⌈72 min × 1.0⌉, `creditInfo` text), `ui/select`, `ui/switch`, `ui/alert`, `ui/info-list` |
| 9 | Caption "Its text goes out with the request." | `confirm()` emits the content → `formData.append('prompt', …)` → `user_prompt` on the server |

**Wording deliberately avoided:** training, guarantees, agents, and any comparison of detection quality.

**Tools:** brag-slim from `latent-spaces/brag@0637943` (`/brag-lite` isn't installed). From npm: Tailwind CSS 4.1.16 (the client's version), `lucide-static` 0.548.0, and the Inter and JetBrains Mono fonts. I also used Playwright Chromium, ffmpeg, and esbuild/`node:sqlite` for the test.
