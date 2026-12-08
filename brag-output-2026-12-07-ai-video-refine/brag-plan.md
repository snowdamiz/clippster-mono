# Clippster: AI video, refined by hand (brag plan)

Skill: `/brag-lite` isn't installed and doesn't exist in `latent-spaces/brag`. This film follows that repo's lightweight skill, `/brag-slim` (`skills/brag-slim/SKILL.md`).

**Format:** 1920×1080, 30 fps, 30.0 s (900 frames). The brief asked for 25–30 s, which overrides the skill's 15–25 s default.
**Tone:** `polished`. It uses the app's dark design system, and the motion comes from the real editing flow.
**Music:** 120 BPM in A minor. One beat is 0.5 s (15 frames). Scene cuts land on beats, and every click lands on the 1/16 grid.
**Angle:** "Start with AI. Finish with your judgment."

## What it is
In Clippster's AI video workspace (`/ai-video`, `AIVideoSession.vue`), the AI builds a whole composition from your clips. You then refine it on a real timeline with a Properties panel. Inspector edits are local document edits: `applyEdit` in `useAIVideoProject.ts` is commented "no AI, no credits". Chat messages work differently. Each one starts another agent run (`revise`), and the chat header says "Changes use 5 credits each".

- **Who it's for:** streamers and editors who want the AI's first cut but not its every choice.
- **Hook:** an AI-built title card with a generic, three-line headline.
- **Highlights:** (1) rewrite the title in Properties, (2) trim the shot that drags so the rest ripples up, (3) swap a harsh flash for a dissolve.
- **Punchline:** replay the refined cut, then export it.

## The three edits (each one is a direct inspector edit; none uses chat)
| # | Control (verified) | Before | After | Function that runs |
|---|---|---|---|---|
| 1 | Text lane block → ShotInspector **Text › Headline** input | "Every great climb begins with one small step toward the light" (3 lines) | "Sub-10. Finally." (1 line) | `setBlockText` → `project.editText` (600 ms debounce) |
| 2 | Video lane block (Shot 3) → BlockTimingInspector **Duration (seconds)** | 4.5 s, total 17.0 s | 3.0 s, total 15.5 s; shots 4–5 move up 1.5 s | `trimBlock(…, 'end', −1.5)` → `project.applyEdit` |
| 3 | Transitions lane block → TransitionInspector **Incoming transition** select | `flash` into the end card | `dissolve` (0.4 s overlap) | TransitionInspector `change()` → `project.applyEdit` |

The chat stays visible on screen but is never used, so no AI rebuild is shown as if it were an instant edit.

## Fictional subject and fixtures
The video is *Lantern Tide — sub-10 recap*, a recap of a run of a made-up lighthouse platformer. No real users, channels or media appear. The project, chat history, source clip, music and footage pixels are fixtures, labelled on screen ("Fixture project · footage drawn for this film"). See `scene-evidence.md` and `evidence/`.

## Storyboard (durations sum to 30.0 s)
| # | Time | Scene | Caption |
|---|---|---|---|
| 1 | 0.0–3.0 | **Hook.** The AI-built composition plays full frame. The camera then pulls out of the player into the workspace. | "Clippster's AI built this video." |
| 2 | 3.0–6.0 | **Workspace.** Chat rail on the left, the player, Properties ("Nothing selected") and the timeline with the playhead moving. Pause. | "Chat asks the AI again. Properties edit it directly." |
| 3 | 6.0–11.5 | **Edit 1: title.** A ruler click seeks to 1.5 s. The camera follows the Text block into Properties, the Headline is selected and retyped, and after the debounce the preview reloads with the new title. | "Rewrite the AI's title — a direct edit, no new AI run." |
| 4 | 11.5–17.0 | **Edit 2: shot timing.** Scroll the timeline and select Shot 3. Duration goes from 4.5 to 3 (Enter). Blocks ripple, the total changes from 00:00:17:00 to 00:00:15:15, and playback runs across the new cut. | "Trim the shot that drags. Everything after it moves up." |
| 5 | 17.0–22.0 | **Edit 3: transition.** Play the old flash into the end card, select the transition block, choose `dissolve` from Incoming transition, then play the dissolve. | "Swap the hard flash for a dissolve." |
| 6 | 22.0–26.0 | **Replay.** Go to start, play, and the camera moves into the player. Three excerpts are labelled "Replay · excerpts". | "Start with AI. Finish with your judgment." |
| 7 | 26.0–28.5 | **Export.** Header Export opens the Export video dialog (16:9 original). Export video → "Rendering… N%" (time compressed) → "Saved 1 video". | "Export the refined cut." |
| 8 | 28.5–30.0 | **End card.** Clippster logo and the angle line. | — |

## Visual identity
The UI uses class lists copied from the Vue components and `components/ui` cva variants, compiled with the project's own `style.css` (Tailwind 4.1.18, `styles/theme.css`, `styles/tailwind-theme.css`). Fonts are Inter (UI), JetBrains Mono (timecode) and Montserrat 800/900 (the composition). The icons are Lucide 0.548.0, the same version as `lucide-vue-next` in the client.

## Sound
The soundtrack is 120 BPM: a soft kick from 3 s, sub-bass, off-beat hats and a pad. Plucks play only under the AI composition (hook and replay). UI clicks and key ticks are pitched to the key and placed on the grid. A short swell leads into the replay, and a resolved C chord sits on the end card.
