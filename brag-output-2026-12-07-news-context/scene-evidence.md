# Scene-to-source evidence: “Current news context” film

Repo: `clippster-mono`, committed `HEAD` = `a84cc52e`. Server line numbers refer to `git show HEAD:<path>`. No application code was changed. No detection ran, nothing was published and no paid API was called. Everything new lives in this output folder.

## 1. What the shipped (committed) code actually does

### Collection and storage
| Behavior | Source |
|---|---|
| `NewsPoller` starts with the app's background workers (`application.ex:103`, unless `:background_workers` is false) and fetches about **every 25 minutes**, 20 articles per fetch | `news/news_poller.ex:11`, `:34` |
| Requests TheNewsAPI `/news/all` for **`general,tech,sports,business,entertainment`**, English, published in the **last 6 hours** | `news/thenewsapi_client.ex:30`, `:35-46` |
| Articles are upserted into Postgres `news_articles` (uuid, title, description, snippet, url, image_url, published_at, source, categories, locale, relevance_score, is_featured) | `news.ex:89`, `news/news_article.ex` |
| Articles older than **24 h** are deleted hourly | `news/news_poller.ex:13`, `news.ex:72` |
| Needs the `THENEWSAPI_KEY` env var. Without it, the fetch logs a warning and retries | `config/runtime.exs:243-244` (HEAD), `news.ex:89` |

### Ranking (“relevance”)
`News.list_news_articles/1` (`news.ex:20`) takes the 50 newest stored articles and scores each one by adding up:
- the provider's relevance score, if present
- **+0.18 for each transcript keyword** found in the title, description, snippet or source (`:239`)
- +0.75 if the article is featured
- recency: +0.7 if ≤2 h old, +0.45 if ≤6 h, +0.25 if ≤12 h (`:249-255`)
- a category bonus (not used by detection, which passes `categories: nil`)

### What reaches the detection model
`News.format_for_ai_context/1` (`news.ex:155`) writes the following for each article: **title, source, published time (UTC), relevance score, description (or snippet), categories**. URL and image are **not** sent.

### How it reaches detection, by path
| Path | Handler (HEAD `clips_controller.ex`) | Prompt builder | News behavior |
|---|---|---|---|
| Recorded video, chunked | `:528-534` | `SystemPrompt.get_with_detection_context` / `get_with_enhanced_detection_context` (`system_prompt.ex:341`, `:359`) → `DetectionContext.build` | Up to 16 transcript keywords (`detection_context.ex:104-118`) rank the articles. How much news is included, and the scoring ceiling, depend on the prompt category (below). |
| Recorded video, single file | `:1813-1824` | same | same |
| Real-time (live) | `:3917-3918` | `SystemPrompt.get_with_full_context` (`system_prompt.ex:297`) | The top 10 stored articles, ranked **without** transcript keywords (recency, featured status, provider score). Instruction tiers: direct reaction +15, discussion +10, tangential +5. The model is told to mention the connection in `reason`. |

Recorded-video prompt-category rules (`detection_context.ex:60-91`):
- **Default / general / IRL prompts:** 6 articles, with the instruction “use only when transcript keywords overlap a current event. Do not boost generic commentary.” Ceiling: direct named reaction +10, clear discussion +6, weak/tangential +0.
- **Prompts mentioning breaking news / current events / trending:** 10 articles. Ceiling +15 / +10 / +0.
- **Other categories (gaming, gambling, music):** 4 articles, used only when the topic is named directly, up to +6.

These are instructions *to the model* inside its overall virality score (hook 25%, emotional arousal 20%, shareability 25%, retention 15%, platform fit 10%, creator 5%: `system_prompt.ex:207-213`). The server does not add a separate news score.

`SystemPrompt.get_with_news_context` exists but has no callers.

### Claims this supports, and the wording used
- “Clippster’s server collects current reporting and keeps it on hand”: poller + database.
- “The stories that best match what the creator said go to clip detection”: keyword ranking, top N included (recorded-video path).
- “News relevance is one signal, weighed with the hook, energy and pacing”: news is a capped adjustment inside the composite score, and generic mentions get +0.
- **“Up-to-date”, not “real-time”:** the feed refreshes every ~25 min, and each fetch looks back 6 h.

### Deliberately not claimed
No independent fact-checking of articles. No guaranteed virality or engagement gains. No claim that every mention gets a boost (the code says otherwise). No claim of exhaustive coverage. No live prices, trading volume or live sports scores (there's no such integration; `PriceService` is a SOL/USD wallet rate unrelated to news).

## 2. Coverage: verified vs. excluded

| Topic card in film | Basis |
|---|---|
| Major news | TheNewsAPI `general` category (committed default) |
| Sports | `sports` category (news reporting only; **not** live scores) |
| Technology | `tech` category |
| Business | `business` category |
| Entertainment | `entertainment` category |

**Excluded: unfinished local changes.** The working tree has uncommitted edits to `news.ex`, `news_poller.ex`, `thenewsapi_client.ex` and `news_controller.ex`. It also has **untracked** `news/coverage.ex`, `news/request_budget.ex` and the migration `20261208000001_add_news_request_budget.exs`. Together these add a rotating feed with dedicated finance/economy, stocks/earnings, crypto, politics, science, health and food/travel searches, plus a request budget. They are uncommitted, the migration hasn't run, there are no news tests, and the path couldn't be run here (no database, no API key). So **markets, economy, crypto and politics are not featured.** Some such stories may arrive through the committed `general`/`business` feeds, but there's no dedicated, verified coverage.

## 3. How the frames were made

| Scene | Layer | Real / fixture / illustrative |
|---|---|---|
| 1, 6 | Watch-along stream (Halcyra keynote, chat, illustrated facecam) drawn in HTML/SVG | **Illustrative, fictional.** Tagged “FICTIONAL DEMO”. |
| 1, 6 | Subtitle styling follows the repo's `createDefaultSubtitleSettings()` (Montserrat 800, white, black outline, yellow karaoke word) | Style from repo; rendering is illustrative |
| 2 | Headline card, transcript card and match pill | **Editorial illustration**, tagged on screen. Fields (source, published time, summary, topic) mirror what `format_for_ai_context` sends. |
| 3 | Three-node flow and its copy | **Editorial illustration** of the traced path. Fictional headlines are tagged. |
| 4 | Video library page, project folder modal, Clips tab, detection-progress state, clip row | **Real components** (`ClipsTabView.vue`, `LibraryProjectCard`, `Modal`, `SegmentedControl`, `PageLayout`, `AppBrand`, `SidebarNavigationItem`) from the client source, served by Vite with the app's own CSS/tokens and rendered in headless Chrome (1600×900 @2.4×). The page shell mirrors `ProjectLibraryView.vue` / `Projects.vue` class lists, reusing the harness from the earlier live-clip film. The stage strings and icon (“Detecting clips”, “Analyzing transcript for clip-worthy moments…”, “Analyzing for clips…”, Brain) are copied from `ClipsTab.vue:1022-1103`, `:1256`. |
| 4 | Clip data: title, reason “Reacts to today’s Halcyra Fold launch news at $799”, 1:14:06–1:14:28, Run 1, Default (Viral Moments) | **Fixture** (`src/film/fixtures.ts`). Not from a detection run. Virality and confidence scores are set to null so **no score appears**. The reason field (`current_version_detection_reason`) is where the model's `reason` text appears in the real app. |
| 4 | Inline player content | The fictional stream, composited into the player's measured rectangle |
| 5 | Topic cards | **Editorial**. Limited to the verified committed categories. |
| 6 | Clippster icon and wordmark | Repo assets `client/public/logo-titlebar.svg`, `logo.svg`. Colors are the theme tokens from `client/src/styles/theme.css` (`--brand #38bdf8`, `--ai #a78bfa`, `--canvas #0a0c10`). Font: Inter. |
| All | Music and effects | Original synthesized score (`work`/`scripts/music.py`, adapted from the earlier film's script) |

## 4. One identity throughout
| Field | Value |
|---|---|
| Creator / platform | `rio_reacts`, Twitch VOD (fictional) |
| Project | `rio_reacts - Halcyra launch watch-along` |
| Event | Halcyra unveils the Fold, its first foldable phone, at $799 (fictional) |
| Article | Demo Wire, published Dec 7, 2026 · 6:21 PM UTC, Technology (fictional) |
| Reaction | VOD 1:14:06, “…wait. $799?? For the Fold?? Halcyra just undercut everybody!” |
| Matching keywords | `halcyra`, `fold` (both survive `extract_keywords`: ≥4 chars, not stop words) |
| Clip | “Rio loses it at the $799 Fold price”, 1:14:06–1:14:28 (0:22) |

## 5. Final file checks
- `clippster-news-context.mp4`: H.264 High, 1920×1080, 30 fps, **1320 frames** (44.000 s × 30), AAC 192 kb/s 48 kHz stereo, faststart. Frame 0 is the poster (the settled end card).
- Audio: −14.7 LUFS integrated, −0.9 dBFS peak.
- Frames were pulled from the encoded file at every scene's state changes and at all five cut points. Cuts dip through the panel color, with no double exposure. Text is settled for its read time, and nothing overflows.

## 6. Limitations
- The detection result is a fixture. To show a real result, run a recorded-video detection (it costs credits and needs authorization) on a stream where the creator names a story currently in the news feed, then replace the Scene 4 fixture.
- The production news feed wasn't observed (no API key or database here). The film shows how the code works, not live articles.
- The project folder shell and app chrome mirror the real markup; the child components are real.
