# Scene-to-source evidence, fixtures and checks

All paths are relative to `clippster-mono/` (source snapshot at commit `a84cc52e`).

## How the film was made

The film shows the **real** Vue pages `client/src/pages/ClipperDirectoryPage.vue` and `client/src/pages/ClipperPublicProfilePage.vue`. They are mounted under a real `vue-router` and the real Pinia stores, and they use their real child components:

- `PageLayout`, `SearchField` and `CustomDropdown`
- `directory/FilterMenu`, `directory/FilterToggle` and `directory/ClipperCard`
- `Avatar`, `Badge`, `PlatformLogo` and `Modal`

All styling comes from the app's stylesheets.

Only three modules are swapped, and only for the film (`work/harness/vite.film.config.ts`):

| Module | Replaced with | Why |
|---|---|---|
| `@/services/api` (axios) | `film/mocks/api.ts`: a fixture server | It answers `GET /clippers` with a line-for-line port of the server filters and refuses every write. |
| `@/stores/auth` | `film/mocks/auth.ts` | Signs in a fictional organization owner, "Demo Studio". |
| `@/services/database/user-preferences` | `film/mocks/userPreferencesDb.ts` | Same defaults, without Tauri SQL. |

**Every interaction is a real Playwright mouse click or key press** on the live components, in this order:

1. Open Specialties, tick Gaming, press Esc.
2. Open Platforms, tick TikTok, press Esc.
3. Toggle Available.
4. Click Nova's card.
5. Click the Featured clip.
6. Click the modal's ✕.

The page's own `listClippers()` builds each query. A film clock (`__tick`) pauses every CSS and Web animation and seeks it to film time, and seeks the `<video>` frame by frame, so every frame is reproducible.

Layers added for the film only (in `work/harness/src/film/`, never part of the app):

- the cursor
- the brand-colored highlight rings
- the card enter and exit motion (FLIP: surviving cards slide from their old grid position; cards that drop out fade and shrink)
- the camera moves, captions, demo label and end card, all added in post (`compose.py`)

One more change applies only in the film: the native `<video>` control bar is hidden. The capture holds the video paused between frames, so the bar would otherwise show a stale "paused" icon.

## Filter behaviour, traced through the source

| Control | Client | Request | Server |
|---|---|---|---|
| Search | `ClipperDirectoryPage.vue` `visibleClippers`: **client-side** match on `display_name` / `bio` over the loaded results | not sent | — |
| Experience | `CustomDropdown`. Options: Any experience + `EXPERIENCE_LEVELS` (Beginner, Intermediate, Experienced, Professional). | `experience_level=<value>` (omitted for "any") | `filter_by_experience_level`: exact match |
| Specialties | `FilterMenu`, a multi-select. Options: `SPECIALTY_TAGS` (Gaming, IRL, Just Chatting, Esports, Music, Sports, News, Crypto, Comedy, Educational, ASMR, Creative, Podcasts). | `specialty_tags=a,b` | `filter_by_specialty_tags`: Postgres `&&` (overlap, so **any** of the selected tags matches) |
| Platforms | `FilterMenu`. Options: `PREFERRED_PLATFORMS` (TikTok, Instagram, YouTube, X (Twitter), Facebook, Snapchat). | `preferred_platforms=a,b` | `filter_by_preferred_platforms`: `&&` overlap |
| Available | `FilterToggle`, bound to `looking_for_work` | `looking_for_work=true` (omitted when off) | `filter_by_looking_for_work`: `looking_for_work == true` |
| Verified | `FilterToggle`, bound to `verified_only` | `verified_only=true` | `filter_by_verified`: `is_verified == true` |

- **Combining filters:** different filters combine with AND; tags inside one filter combine with OR.
- **Ordering:** `list_public_profiles` sorts `desc: is_verified, desc: total_campaigns_completed`.
- **Visibility:** `visible_in_public_directory` requires a public profile, a display name, a slug, a non-basic tier and some content. On the client, `isDirectoryVisibleProfile` filters the results again.

Sources:

- client: `client/src/services/clipperProfilesApi.ts` (`listClippers`, constants)
- server controller: `server/lib/clippster_server_web/controllers/clipper_profiles_controller.ex` (`index/2`, `parse_bool/1`, `parse_array/1`)
- server context: `server/lib/clippster_server/clipper_profiles.ex` (`list_public_profiles/1`, `apply_filters/2`)

The public website's `landing/src/pages/ClipperDirectoryPage.tsx` (80 lines) is a plain list with **no filters**. That is why the film uses the app directory.

## Scenes and their sources

| Scene | Source |
|---|---|
| 1. Directory | `ClipperDirectoryPage.vue` template. The header reads "Clipper directory" with a Leaderboard action. The toolbar holds the filters, and the result count text is "`N` clippers". Each card is `components/directory/ClipperCard.vue`: avatar, name, verified mark, experience · Available, bio, up to 3 specialty badges, campaigns and endorsements counts, platform logos. |
| 1. Invite on cards | The `#action` slot of `ClipperDirectoryPage.vue`. It shows only when `canInviteClippers` is true (organization account with an owned organization). Shown in the film, **never pressed**. |
| 2–4. Filters | `FilterMenu.vue` (a reka `DropdownMenu` with checkbox items; the trigger shows a count badge when active) and `FilterToggle.vue` (`role="switch"`, brand-soft when on). Each change calls `loadClippers()`, which calls `listClippers()`. The "Clear filters" ✕ that appears is the page's `hasActiveFilters` button. |
| 5. Open profile | The card's full-size `router-link :to="/clippers/${slug}"`. The route resolves to `ClipperPublicProfilePage.vue`. |
| 6. Identity | `.cp-identity`: avatar, name, the **Available for work** tag (`looking_for_work`), `@slug`, bio, specialty tags (`getSpecialtyTagLabel`), and the Contact, Endorse and Share actions. Contact is gated on `authStore.isAuthenticated` and means `router.push('/messages?to=…')`. **Not pressed.** |
| 6. Stats | `profileStats`: Campaigns, Clips delivered, Endorsements. Total views is omitted because the fixture value is 0. |
| 7. Platforms aside | The `cp-aside` "Platforms" section. It renders `preferred_platforms` with `PlatformLogo` when `social_accounts` is empty, as it is in every fixture. |
| 8. Portfolio | `publicPortfolio()` (`packages/profile-design/portfolio.ts`) takes the first 3 clips and marks the first one "Featured". Clicking calls `openVideoPlayer`, which fetches `getPublicPortfolioClipPresignedUrl` and opens `Modal` with the `<video>`. Thumbnails come from `getPublicPortfolioClipThumbnailPresignedUrl`. Close is the modal's ✕ button (aria-label "Close"). |

## Recorded API log (from `capture.json`)

```
GET /clippers                                                                  → dexokafor, junopark, theolang, novareyes, kaimercer, mirasolis, ravichen, lenavos  (8)
GET /clippers?specialty_tags=gaming                                            → junopark, theolang, novareyes, kaimercer, ravichen                                   (5)
GET /clippers?specialty_tags=gaming&preferred_platforms=tiktok                 → theolang, novareyes, kaimercer                                                       (3)
GET /clippers?looking_for_work=true&specialty_tags=gaming&preferred_platforms=tiktok → novareyes, kaimercer                                                           (2)
GET /clippers/novareyes
GET /clippers/novareyes/portfolio-clips/{101,102,103}/thumbnail-presigned-url
GET /clippers/novareyes/portfolio-clips/101/presigned-url
```

**No POST, PUT or DELETE was attempted:** no invites, messages or endorsements were sent. Production was never contacted, because the harness API points at in-page fixtures only.

## Fixture data (all fictional)

None of these are real people, customers or accounts.

- **Endorsements:** the cards' endorsement numbers are fixture values. No endorsement records or organization names were created.
- **Clips delivered:** each figure is campaigns × 6, except Nova's 312.
- **Total views:** 0 for everyone.
- **Links and accounts:** no channel links or social accounts, so nothing points at a real handle.

| Name | Specialties | Platforms | Available | Verified | Exp. | Campaigns | Endorsements | After Gaming | After TikTok | After Available |
|---|---|---|---|---|---|---|---|---|---|---|
| Dex Okafor | Sports, News | YouTube, X | no | yes | Professional | 40 | 6 | ✗ | | |
| Juno Park | Gaming, Esports | YouTube, X | yes | yes | Professional | 33 | 5 | ✓ | ✗ | |
| Theo Lang | Gaming, IRL | TikTok | no | yes | Experienced | 27 | 4 | ✓ | ✓ | ✗ |
| **Nova Reyes** | **Gaming**, Esports, Just Chatting | **TikTok**, YouTube | **yes** | no | Professional | 48 | 0 | ✓ | ✓ | ✓ |
| Kai Mercer | Gaming, Comedy | TikTok, Instagram | yes | no | Experienced | 21 | 3 | ✓ | ✓ | ✓ |
| Mira Solis | Music, Creative | Instagram, TikTok | yes | no | Intermediate | 15 | 2 | ✗ | | |
| Ravi Chen | Gaming, Educational | YouTube | yes | no | Intermediate | 12 | 1 | ✓ | ✗ | |
| Lena Vos | Podcasts, Just Chatting | TikTok, YouTube | yes | no | Beginner | 9 | 0 | ✗ | | |

**Nova's other fixture fields:** content styles Highlights, Subtitles, Meme; timezone America/Los_Angeles; response time ~4 h; languages English, Spanish; 312 clips delivered.

**Avatars:** generated gradient tiles with initials (`public/film/avatars/`). There are no faces.

**Portfolio media:** three 6-second clips drawn procedurally for this film (`work/harness/public/film/gen/game.html`). They show an invented top-down arena game with clipper-style captions: "1v3 clutch in the final circle", "Rotation read: zone call" and "Chat called it". No real game, streamer or footage is used.

## Checks run

- **Filter consistency:** at every frame, the visible card names were read from the DOM (`capture.json` → `frames[].cards`). They change only at the click frames (4.00 s → 5 cards, 6.67 s → 3, 8.47 s → 2) and match the server-port results above. The chosen profile satisfies every active filter: `gaming ∈ specialty_tags`, `tiktok ∈ preferred_platforms`, `looking_for_work = true`. The profile page shows the same three facts: the Gaming tag, the Platforms → TikTok tag and Available for work.
- **Portfolio playback:** the modal's `<video src="/film/clips/clutch.mp4">` was seeked on 145 frames, from 17.17 s to 21.97 s. Clip time rises steadily from 0.00 to 4.80 s, covering the "FINAL CIRCLE → 1 v 3 → NO WAY → CLUTCH!" beats. The stills confirm the picture advances.
- **Transitions:** stills were pulled from the encoded MP4 at each animation's end and start points:
  - FLIP exits and moves at 4.17, 4.33 and 4.5 s, and at 6.83, 7.0, 8.6 and 8.8 s
  - the dip into the profile at 10.9 and 11.1 s
  - the modal opening at 17.3 and 17.4 s
  - the modal closing at 22.07 and 22.2 s

  No overflow or stuck overlays were found. The FLIP is staggered (exits first, then moves after 160 ms) to avoid a muddy double exposure.
- **Encoded file:** `brag.mp4` is H.264 1920×1080 at 30 fps, 750 frames, 25.000 s, with 48 kHz stereo AAC. Frame 0 is the poster (`brag.jpg`, the settled end card at 24.67 s) replacing the original frame, so the duration and the audio sync are unchanged.
- **Console:** no page errors during capture.

## Tools

These came from npm into a throwaway cloud workspace: Vite 6, `@vitejs/plugin-vue`, Vue, vue-router, Pinia, reka-ui, radix-vue, lucide-vue-next, Tailwind 4 and `@tauri-apps/api` (JS shim only). Nothing was installed in your repo or on your machine. Rendering used headless Chrome (Playwright), Python (Pillow, NumPy) and ffmpeg.
