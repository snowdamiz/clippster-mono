# Clippster: "Your work deserves a link" (brag-slim plan)

**What it is:** Clippster's clipper profile turns a clipper's best clips into a public web portfolio at `clippster.app/clippers/<slug>`.
**Who it's for:** clippers who need to show their work to organizations, campaign owners and anyone they apply to.
**What sets it apart:** the portfolio lives on the open web, outside the app. Anyone can open the link and play the clips without the app or an account.
**Visual hook:** three portfolio clips playing, then a single URL that leaves the app.
**Real UI shown:** desktop app *My profile*, *Edit profile* (`ClipperProfileEditor.vue`), *Add portfolio clip* dialog, the app's own public profile page and **Share**, then the production `landing/` build of `ClipperPublicProfilePage.tsx` opened signed-out.
**Share caption:** One portfolio. A link you can share anywhere.

Tone: `default` (punchy, clean), 1920×1080, 30 fps, **30.0 s**. Music: 120 BPM (beat 0.5 s, bar 2 s), C–G–Am–F, cuts on beats.

## Identity (fictional, fixed for every scene)

| Field | Value |
|---|---|
| Display name | Mira Vale |
| Profile URL | `/clippers/mira-vale-demo` → `https://clippster.app/clippers/mira-vale-demo` (not live; checked 404 on 2026-12-07) |
| Bio | I cut IRL and Just Chatting streams into tight vertical clips: fast hooks, clean captions, no dead air. |
| Specialties | IRL, Just Chatting, Gaming |
| Portfolio | Hot sauce, level 7 · Speedrun reset at 0:03 · Chat names the cat (original illustrated clips) |
| Account email | mira.vale@example.com (reserved domain) |

## Storyboard

| # | Time | Beat | Screen | Action |
|---|---|---|---|---|
| 1 | 0.0–3.0 | hook | Title on profile-design dark | Three portfolio clips pop in on beats; "Your work deserves a link." settles at 1.0 s |
| 2 | 3.0–5.0 | app | My profile (real page) | Cursor → **Edit profile** (click 4.0) → editor |
| 3 | 5.0–10.0 | build | Edit profile, Basic information (zoom) | Type name, `/clippers/` URL, bio; toggle IRL, Just Chatting, Gaming |
| 4 | 10.0–13.0 | portfolio | Portfolio clips → Add portfolio clip → My clips | Pick a built clip → "Clip added to your portfolio" → 3/3 |
| 5 | 13.0–16.0 | publish | Visibility row + save bar | Switch to **Public** → **Save changes** → "Profile saved", header gains "View public profile" |
| 6 | 16.0–19.0 | link | App's public profile page | **Share** → toast "Link copied"; URL lifts out of the app |
| 7 | 19.0–20.5 | exit | Desktop | App window shrinks away; an ordinary browser slides in, URL in hand |
| 8 | 20.5–24.0 | share | Browser on an *illustrative* generic settings page | Paste into a "Link in bio" field; then four plain cards: message, email, application, personal site |
| 9 | 24.0–27.5 | open | Browser, signed-out, `clippster.app/clippers/mira-vale-demo` | Real landing page loads; play the featured clip in its player |
| 10 | 27.5–30.0 | punchline | Same web portfolio | "One portfolio. A link you can share anywhere." + URL |

Labels on screen: "In the Clippster app" (2–6), "Outside the app" (7–10), "Illustrative example" (8), "Signed out · no account needed to view or play" (9).

## Sound
120 BPM electronic bed in C: four-on-the-floor kick from 2.0 s, closed hats, plucked bass, a soft pad; click ticks on cursor clicks, a C-major chime on "Link copied", a filtered noise sweep into scene 7. All on the beat grid from frame 0.
