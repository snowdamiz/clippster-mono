# Clippster: one recording → a planned week (30 s, 1920×1080, 30 fps)

Made with the **brag-slim** fallback from `latent-spaces/brag` (`skills/brag-slim/SKILL.md`). No `/brag-lite` skill was installed, and the repo has no `brag-lite`.

**Angle:** follow one fictional podcast recording, *Late Ledger, Ep. 42* (58:14), through import, clip detection, review and three builds, then into the Content Calendar, where each build is dragged onto a different day and scheduled through the real `ScheduleClipDialog`. "A week of content" here means three deliberate choices made by hand: one clip, one day, one account, one time and one caption at a time. The film doesn't show a weekly generator, bulk scheduling, or a promised number of clips.

**Hook:** the recording itself, full frame: "One 58-minute podcast recording."
**Punchline:** the populated week (Tue / Thu / Sat), each post next to a short preview of its clip, marked **Built · 16:9** and **Pending · not published**.

**Tone:** polished. **Identity:** the repo's own theme tokens, Inter and lucide icons, plus `client/public/logo.svg`. Every app screen is a screenshot of real Clippster components rendered from the repo with fixture services.
**Music:** an original synthesized track at 120 BPM in A minor (adapted from the earlier liveclip-film score script). Every real click gets a quiet tick on the same grid.

## Fixture identity carried through every scene

| # | Detected moment | Span | Virality (fixture) | Built? | Scheduled |
|---|---|---|---|---|---|
| 1 | Why we fired our biggest client | 06:12–06:53 (0:41) | 94% | 16:9 | Tue Dec 8, 12:30 PM · YouTube · Late Ledger (demo) |
| 2 | Never price by the hour | 14:40–15:32 (0:52) | 89% | 16:9 | Thu Dec 10, 6:00 PM · Instagram · @lateledger.demo |
| 3 | The 3 a.m. phone call | 22:05–22:34 (0:29) | 78% | no | — |
| 4 | The spreadsheet that ran the company | 31:18–31:51 (0:33) | 86% | 16:9 | Sat Dec 12, 9:30 AM · X · @lateledger_demo |
| 5 | Listener question: hiring a friend | 47:02–47:49 (0:47) | 72% | no | — |

The same thumbnail image is used for each clip's detected row, the inline preview, the "Built clips" sidebar entry, the drag ghost, the schedule-dialog summary, the day-panel thumbnail and the end-card preview.

## Storyboard

| # | Time (s) | Screen (real component) | Action | Caption |
|---|---|---|---|---|
| 1 | 0.0–2.0 | Fixture recording (wide shot) | Recording plays | One 58-minute podcast recording. |
| 2 | 2.0–4.6 | Video library → `ProjectDialog` | **New project**, name + description typed, **Select videos from computer** → `late-ledger-ep42-full.mp4`, **Create project** | Import it as a project. |
| 3 | 4.6–6.5 | Library card hover actions → `ClipDetectionConfirmDialog` | **Detect clips**, prompt **Podcast highlights**, **Detect clips** | Run clip detection on the full episode. |
| 4 | 6.5–8.5 | Card shows **Detecting…** + real toasts | Overlay counts 00:00 → 58:14, labelled "time compressed" | — |
| 5 | 8.5–11.0 | "Detection Complete" toast → folder dialog → **Clips** tab (`ClipsTabView`) | The recording's timeline shows five spans, and each one flies into its row | Five moments, each with its own timestamps. |
| 6 | 11.0–13.8 | Clip #1 preview → ⋮ **Build clip** → `ClipBuildSettingsView` | 16:9 → **Next** → **Next** → **Build 1 video** → building overlay → Completed | Review a moment, then build it. |
| 7 | 13.8–17.7 | Same, for #2 and #4 | Completed section shows 3 | Three clips built from the same recording. |
| 8 | 17.7–19.0 | Sidebar → **Calendar** (`ContentCalendar`) → **Week** | `ClipsSidebar` "Built clips 3" | Built clips wait beside the calendar. |
| 9 | 19.0–19.8 | Real mouse drag (sidebar `mousedown` handlers) | #1 dropped on **Tue 8** | — |
| 10 | 19.8–22.4 | `ScheduleClipDialog` | **YouTube**, account, time **12:30 PM**, caption typed, **Schedule (1)** | Tue · YouTube · 12:30 PM |
| 11 | 22.6–27.0 | Drag + dialog ×2 | #2 → Thu, Instagram 6:00 PM; #4 → Sat, X 9:30 AM | Thu · Instagram · 6:00 PM / Sat · X · 9:30 AM |
| 12 | 27.0–30.0 | Populated week + preview cards | Each clip plays briefly beside its post; end line + disclosure | One recording. A planned week. |

Poster: the settled end frame at 29.5 s, also baked in as frame 0.

## Deliberate omissions

- **Workspace after create.** For a single-video project, `handleProjectSubmit` opens `ProjectWorkspaceDialog` right away. The film cuts from **Create project** to the library card, which is where the next real step (the card's **Detect clips** action) starts.
- **Vertical framing.** Builds use the default 16:9 ratio, so the Framing step is skipped (`useClipBuildNavigation` only shows it for portrait ratios). That keeps three builds short enough to show. The chosen platforms (YouTube, Instagram, X) accept 16:9.
- **Publishing.** The film ends on **Pending**, which is the status the server writes when a post is scheduled (see evidence). Nothing is published.
