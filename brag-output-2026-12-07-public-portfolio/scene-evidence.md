# Scene-to-source evidence: "Your work deserves a link"

Repo: `clippster-mono` at `a84cc52e` (Mon Dec 7 11:46 2026 -0800). The working tree had one unrelated modified file (`client/src/editor/lib/commands/transcript/delete-transcript-words.ts`) plus untracked `brag-output-*` folders. No tracked file was changed for this film. Line numbers refer to that commit.

Skill: `/brag-lite` is not installed in this session. Its current lightweight equivalent `/brag-slim` was used, from `latent-spaces/brag` at `06379432` (`skills/brag-slim/SKILL.md`).

## What is real, what is fixture

| Layer | Status | Detail |
|---|---|---|
| Desktop app UI | **Real components** | `client/src` Vue pages and components with the client's `style.css`, theme tokens, Tailwind v4 and fonts, run by Vite with the client's own aliases (`client/film/vite.film.config.ts`). Pages mounted: `layouts/DashboardLayout.vue`, `pages/ClipperProfilePage.vue`, `pages/ClipperProfileEditPage.vue` (→ `ClipperProfileEditor.vue`, `PortfolioClipsSection.vue`, `PortfolioClipDialog.vue`, `SlugInput.vue`), `pages/ClipperPublicProfilePage.vue`, plus `TitleBar`, `Toast`, `DialogHost`. The root is a mirror of `App.vue`'s main branch (`client/film/FilmApp.vue`), because `App.vue` boots the updater, auth gate and sync, which need the native shell. |
| App interactions | **Real, re-timed** | Playwright clicked and typed into the real controls: Edit profile, the name/URL/bio inputs, specialty chips, Add clip → My clips tile (x3), the Public switch, Save changes, View public profile, Share. The film's cursor replays the recorded element positions. Captured at 1440×810, DPR 2. |
| Tauri bridge | **Stub** | `@tauri-apps/*` aliased to `client/film/stubs/tauri.ts`. `@tauri-apps/plugin-sql` answers the two library queries in `getAllClipsWithBuilds` (`services/database/clip-build.ts:750`) from fixture rows (`client/film/stubs/sql.ts`). |
| HTTP API and R2 | **Fixture** | `film/scripts/fixture_api.py`, answered via Playwright routes. It returns the same shapes as `clipper_profiles_controller.ex` and applies the public rule from `ClipperProfiles.public_directory_profile?/1`. Feature flags mirror production's public `/api/settings/feature-flags` as read on 2026-12-07. |
| Portfolio upload | **Real client path, fixture storage** | The real `uploadPortfolioVideo` → `uploadPortfolioClip` → `attachUpload` presigned flow ran: POST presigned-upload, XHR PUT of the file, POST upload with `uploaded_key` and the client-captured `thumbnail`. The fixture kept the exact bytes. The stored video is byte-identical to the library file, and the thumbnails shown on the web are the posters `generateVideoThumbnail` captured. |
| Website | **Real production build, fixture data** | `landing/` built with `vite build` (`VITE_API_URL=https://api.clippster.app/api`) and served at `https://clippster.app` inside Playwright with SPA fallback. `worker.mjs`/`site.mjs` SEO pre-rendering was **not** run (the React page sets the same title client-side: "Mira Vale \| Clipper on Clippster"). |
| Signed-out visitor | **Real fresh browser context** | No cookies and no localStorage. Checked in the page: `auth_token: null`, `user: null`, `document.cookie: ""`. All 7 API calls on the web page went out without an Authorization header. |
| Media | **Fixture, original** | The three clips and the "MV" avatar were drawn by `film/scripts/gen_media.py`. No real footage, streamer or person appears. |
| Browser window and sharing page | **Motion graphic** | The browser chrome is a generic drawing with no browser brand. The "yourprofile" settings page and the four destination cards are labelled on screen as an illustrative example. Nothing was posted or sent. |
| Music and SFX | Synthesized | `film/scripts/music.py`, 120 BPM. |

## Live verification (production, 2026-12-07, before any claim)

| Check | How | Result |
|---|---|---|
| Public profile API without auth | WebFetch (no cookies) `GET api.clippster.app/api/clippers/clippster` | `success: true`, `is_public: true`, one portfolio clip |
| Playback URL without auth | `GET …/clippers/clippster/portfolio-clips/1/presigned-url` | `success: true`, an R2 presigned URL (1-hour expiry) |
| Real browser, signed out | Claude's built-in browser at `https://clippster.app/clippers/clippster`: `localStorage.auth_token` absent. Clicked the clip. | Modal opened, `<video>` playing (`currentTime` 2.96 s, `readyState` 4, 1920×1080), source on `*.r2.cloudflarestorage.com`. Header showed "Discover clippers" and "Open app"; actions were Contact (that profile has a social link) and Share. |
| Illustrative slug is not live | `https://clippster.app/clippers/mira-vale-demo` | HTTP 404, "Profile not found". **The URL in the film is fictional. It is not a live profile.** |

The film's own public view is fixture-based: the production landing build rendered `mira-vale-demo` from fixture API data. Only the `clippster` profile above was checked live, and only to verify access and playback. It does not appear in the film.

## Identity carried through every scene

| Field | Value | Seen in |
|---|---|---|
| Display name | Mira Vale | Editor (typed), app sidebar, app public page, web page, settings example |
| Profile URL | `/clippers/` + `mira-vale-demo` (prefix from `SlugInput`, `ClipperProfileEditor.vue:315`) | Editor (typed), `@mira-vale-demo` handle on both public pages |
| Copied link | `https://clippster.app/clippers/mira-vale-demo` | Read back from the clipboard after the app's Share and the web's Share: identical. Shown in the URL pill, the paste field, the cards, the address bar and the end card |
| Bio | "I cut IRL and Just Chatting streams into tight vertical clips: fast hooks, clean captions, no dead air." (103/500) | Editor, both public pages |
| Specialties | IRL, Just Chatting, Gaming | Editor chips, public tags |
| Portfolio | Hot sauce, level 7 (featured) · Speedrun reset at 0:03 · Chat names the cat, ids 501–503 | My clips picker, 3/3 grid, cover strip, Work tab, player title |
| Stats | 0 campaigns / 0 clips delivered / 0 endorsements (a new profile; no invented numbers) | Both public pages |
| Account | mira.vale@example.com, tier `creator` | App sidebar |

## Scene → source

| # | Scene | Source of truth |
|---|---|---|
| 2 | My profile → **Edit profile** | `pages/ClipperProfilePage.vue:3,15-17` → `/clipper-profile/edit` (`router/index.ts:281-297`) |
| 3 | Name, URL, bio, specialties | `ClipperProfileEditor.vue`: fields are a local draft saved together (`:4-8`). The URL is checked client-side against `SLUG_PATTERN` `/^[a-z0-9]+(?:-[a-z0-9]+)*$/` with min length 2 (`:53`, `validate()`); the server only enforces uniqueness (`clipper_profile.ex:110`, "This URL is already taken"). Bio max 500. The save bar "You have unsaved changes" appears as soon as the draft is dirty. |
| 4 | Add clip → **My clips** → "Clip added to your portfolio" → 3/3 | `PortfolioClipsSection.vue:17` (`MAX_CLIPS = 3`, server `@max_portfolio_clips 3`). `PortfolioClipDialog.vue:42,105-107`: the sources are My clips (built library clips), Upload file and Link. Clips save immediately, outside "Save changes". Server cap 200 MB (`clipper_profiles_controller.ex:413`). |
| 5 | Visibility **Public** → **Save changes** → "Profile saved" | Switch `aria-label="Public profile"` (`ClipperProfileEditor.vue:277-290`), `save()` → `PUT /user/clipper-profile` (`:204`). After save, `ClipperProfileEditPage.vue:36` shows **View public profile** (the saved slug of a public profile only). |
| 6 | App public page → **Share** → "Link copied" | `pages/ClipperPublicProfilePage.vue:519-529`: `VITE_LANDING_URL \|\| 'https://clippster.app'` + `/clippers/{slug}`. The harness left `VITE_LANDING_URL` unset, so it used the shipped default. **Verify that the production desktop build doesn't set a different `VITE_LANDING_URL`.** No env file was read. |
| 7–8 | Leaving the app; paste into a link field | Motion graphic. "Illustrative sharing example · nothing is sent". No Clippster integration is implied. |
| 9 | Signed-out visit + play | `landing/src/main.tsx:144` route, `ClipperPublicProfilePage.tsx`. Load: `GET /api/clippers/:slug` (public scope, `router.ex:282`). Posters: `thumbnail-presigned-url`. **Play:** `playClip` → `GET …/presigned-url` (`:185-197`, `router.ex:289`) → `<video controls autoPlay>` with `controlsList="nodownload"` for non-org viewers. The film's player frames are real screenshots of that modal while playing. The clip image inside the video rect is re-drawn from the identical file for smooth motion; controls and progress come from the screenshots. |
| 10 | End card | Same page, top of profile |

## Public vs. authenticated

| Action on the web page | Signed-out visitor | Source |
|---|---|---|
| View profile, tabs, play clips | Yes | Public API scope |
| Share (copy link) | Yes | `ClipperPublicProfilePage.tsx:268-270` |
| Contact | Only if the clipper has a connected social account or channel link, and then it **opens that external link**. Mira has none, so no Contact button appears in the film. Org owners get in-app messaging. | `:265-267` |
| Endorse | No. Needs a signed-in **organization owner**. | `:355` |
| Download from the player | No (`nodownload`, no PiP) unless org owner | video props |
| "Open app" header button | Goes to `/account`, a private, sign-in area of the website | `:298-300`, `pages.json` private prefixes |

## Things the team should know (found while tracing)

1. **Public visibility has an unstated rule.** `public_directory_profile?/1` (`clipper_profiles.ex:128-145`) also requires the user **not** to be on the `basic` tier, plus some content (bio, tags, clips or stats). A Basic-tier clipper who switches to Public gets a working editor and a copyable link that 404s. The editor's "Organizations can find you in the directory" copy doesn't mention this.
2. **Clip URLs don't check visibility.** `public_portfolio_clip_presigned_url` and the thumbnail variant (`clipper_profiles_controller.ex:600-645`) check only that the clip belongs to the slug's profile. They don't check `is_public` or the tier rule, so a private profile's clips stay streamable to anyone who knows the slug and clip id.
3. The server doesn't validate the slug format; only the editor's `SLUG_PATTERN` does.
4. `SlugInput.vue`'s doc comment and default prefix still say `/clipper/`. The editor passes `/clippers/`, which is correct.

## Files

- `brag.mp4`: 1920×1080, 30 fps, H.264 yuv420p + AAC 48 kHz stereo, 900 frames, 30.000 s. The poster is baked into frame 0.
- `brag.jpg`: poster (frame 879, end card settled).
- `storyboard.png`, `brag-plan.md`, `share-copy.txt`.
- `work/`: capture scripts, harness, fixture API and logs (`api-log.jsonl`, `api-log-web.jsonl`), state manifests (including clipboard read-backs and the signed-out storage check).
