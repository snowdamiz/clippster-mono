# Clippster: clipper leaderboard (25 s, 1920×1080, 30 fps)

Made with the brag-slim fallback (`skills/brag-slim/SKILL.md` from latent-spaces/brag). No `/brag-lite` skill was installed in this session.

**Angle.** The leaderboard is a way in, not a scoreboard. Open it from the clipper directory, read one mode, switch to the other and see the order change, then follow the #1 row to a public profile and play the work.

**Hook.** A title card ("Clipper leaderboard — Explore clipper performance. Open their public portfolios.") hands off to the real directory page, and the cursor clicks **Leaderboard**.
**Punchline.** The real #1 Campaigns row is linked by a line to the clip it leads to: *The rank, and the work behind it.*

**Tone.** Polished and restrained. Motion comes from camera moves, spotlights and real clicks. Nothing counts up, re-sorts or climbs. The leaderboard has no time-series or refresh UI, so the film shows none.
**Identity.** Everything comes from the repo: `styles/theme.css` tokens (canvas, panel, brand sky `#38bdf8`), Inter, lucide icons, the `AppBrand` lockup, and the real `ClipperDirectoryPage`, `ClipperLeaderboardPage` and `ClipperPublicProfilePage` with `PageLayout`, `SegmentedControl`, `Avatar`, `Badge`, `Modal` and `profile-design/profile.css`.
**Music.** An original synthesized track at 120 BPM in D minor. The four clicks land on beats at 2.5, 7.5, 14.5 and 18.5 s, and each gets a quiet UI tick on the same grid.
**Demo labeling.** An amber **DEMO DATA · fictional clippers** pill stays on screen for all 25 s. The end card adds a line: "Demo: fictional clippers, numbers and portfolio clip."

## Storyboard

| # | Time | Screen (real component) | Action and emphasis | Caption |
|---|---|---|---|---|
| 1 | 0.0–1.85 | Title card | Lockup, title and subtitle settle | (title card text) |
| 2 | 1.85–2.65 | `ClipperDirectoryPage` with 8 demo profiles | Window settles, camera pushes to **Leaderboard**, click at 2.5 | — |
| 3 | 2.65–4.4 | `ClipperLeaderboardPage`, defaults **Posts** + **Weekly** | Close-up on the two `SegmentedControl`s, spotlighted | Posts · Weekly |
| 4 | 4.4–7.3 | Posts table | Overview, then a spotlight on the **Posts** and **Views** columns for rows 1–3 (2.5M · 1.9M · 1.3M) with the names in frame | Posts: ranked by views on published posts. |
| 5 | 7.3–9.5 | Click **Campaigns** at 7.5 | Real fetch of `type=campaigns`. Columns change to Clips · Campaigns · Points, rows show "N endorsements" | Campaigns: ranked by points. |
| 6 | 9.6–12.9 | Campaigns table + formula card | Spotlight on **Points**. The card spells out the server formula: Clips delivered ×10 + Campaign views ÷1,000 + Endorsements ×50 + Campaigns ×25, noting that campaign views count but aren't a column | — |
| 7 | 13.1–14.45 | Campaigns table | Spotlight on row #1 Mara Quill (1,072), with the tag "#3 in Posts this week" | Same week, different order. |
| 8 | 14.5–18.45 | Click the row at 14.5 → `ClipperPublicProfilePage` `/clippers/mara-quill` | Identity, **Verified Clipper** badge, then a spotlight on the all-time stats strip | Every row opens a public profile. / Profile totals are all-time. |
| 9 | 18.5–22.8 | Click the **Featured** clip → real `Modal` + `<video>` | The demo clip plays from 1.4 s to 5.4 s | Play the portfolio. |
| 10 | 22.8–25.0 | End card | Dip through the background. The real #1 row (rank + clipper crop and Points crop) connects to the playing clip | The rank, and the work behind it. + demo footnote |

Poster: the settled end card at 24.6 s, also baked in as frame 0.

## Demo dataset (fictional; `work/scripts/dataset.py`)

Week of Mon Dec 7 – Sun Dec 13 2026 (the server's weekly range). The date never appears on screen.

| Clipper | Post views | Posts | Clips | Campaign views | Endorse. | Campaigns | **Points** | Posts rank | Campaigns rank |
|---|---|---|---|---|---|---|---|---|---|
| Oskar Vale | 2,480,000 | 14 | 9 | 410,000 | 1 | 2 | 600 | 1 | 4 |
| Nyx Cuts | 1,920,000 | 22 | 0 | 0 | 0 | 1 | 25 | 2 | 8 |
| Mara Quill | 1,310,000 | 9 | 18 | 642,000 | 3 | 4 | 1,072 | 3 | 1 |
| Ivy Sato | 864,000 | 11 | 6 | 150,000 | 0 | 2 | 260 | 4 | 6 |
| Theo Kaida | 512,000 | 6 | 21 | 388,000 | 1 | 5 | 773 | 5 | 2 |
| Pixel Rook | 298,000 | 17 | 26 | 205,000 | 0 | 6 | 615 | 6 | 3 |
| Rami Holt | 141,000 | 4 | 3 | 22,000 | 0 | 1 | 77 | 7 | 7 |
| Lena Fairmont | 76,400 | 3 | 12 | 96,000 | 2 | 3 | 391 | 8 | 5 |

No ties in either mode, so the order doesn't depend on database row order. Only Mara Quill meets the Verified Clipper badge rule (14 completed campaigns, 9 endorsements). No profile has `is_verified`, so no check icon appears. No Top Clipper or Rising Star badges (see `scene-evidence.md`). No earnings appear anywhere.

## Left out on purpose

- **Monthly.** The period control is shown and labeled, but the film stays on Weekly. One period keeps the mode comparison clean.
- **Rank movement.** Nothing animates a climb. The only cross-mode comparison is a static tag ("#3 in Posts this week") on the Campaigns row.
- **Platform-wide claims.** No "top clippers on Clippster" or "every platform" wording. Posts covers published posts the server counts (X, Instagram, TikTok and YouTube, via `user_posts` and `post_submissions`). Only public profiles with activity in the period are ranked.
