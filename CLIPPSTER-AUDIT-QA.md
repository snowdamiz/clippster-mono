# Clippster audit verification

Numbers follow the original report. All 53 entries have local checks. The table distinguishes simulated inputs and component checks from live delivery and device tests.

## Local verification

565 automated tests passed across the server (334), Rust library (55), desktop Vitest selection (33), mobile (119), web workspace selection (23) and offline Solana verifier (1). Desktop and mobile TypeScript checks passed. The server ran against a disposable PostgreSQL 16 database. No production migrations, transfers or posts were made.

Additional one-off checks used extracted TypeScript handlers with simulated dependencies, a fresh SQLite database, Chrome canvas pixel reads, and synthetic video and audio through FFmpeg. They are excluded from the 565 and do not cover every step of the running app.

## Findings during verification

- Creator restrictions now use the requested team membership. The desktop no longer applies a second account-wide filter over the server response.
- Native pitch shift previously ignored dry/wet mix. A 25% mix now retains the original tone at about three times the amplitude of the shifted tone.
- LLVM 23.1.7 installed via Scoop, but its generated FFmpeg bindings lacked AVFormatContext fields. The Windows build passed using the side-by-side libclang 18.1.1 DLL. The user LIBCLANG_PATH points to its directory. New shells pick up the change. Cargo test used the FFmpeg DLLs from FFMPEG_DIR/bin.

## Release checks

Use an Apple build and physical iPhone for AVFoundation portrait exports. Check the packaged desktop app with multi-cut projects, interrupted Studio capture, mask edges and audio playback. Exercise provider sandbox callbacks, account-linked posting, live streaming and YouTube ingestion with authorized test accounts. The rollout flag still gates individual image editor access when global access is off.

## Issue results

| # | Change or finding | Verification and remaining checks |
|---|---|---|
| 1 | Removed client-specified live debit and duplicate client charge | Client flush sent one transcription request with duration and no second debit. Invalid debit test passed |
| 2 | Require admin access, a server quote and verified settlement for business crypto | Signed admin and invalid-tier checks passed. Offline Solana RPC fixtures accepted matching transfer and rejected wrong addresses, amount and failed transaction. No live funds |
| 3 | Require positive allocations and lock balances | Negative allocation and refund database tests |
| 4 | Prevent ordinary changes and additions from granting ownership | Role regression |
| 5 | Check campaign and nested records against the route organization | Cross-team request test |
| 6 | Require signed authentication for crypto payment routes | Unauthenticated checkout test |
| 7 | Claim payment signatures once across plans and packs | Cross-account replay database test |
| 8 | Require checkout for non-Stripe business upgrades | Unpaid upgrade database test |
| 9 | Authenticate progress sockets and isolate broadcasts by user and project | Socket isolation test |
| 10 | Align pack names and team Stripe prices | Pack validation and credit database tests |
| 11 | Allow promo bundle as a plan payment method | Bundle activation database test |
| 12 | Convert detection hours to minutes once | One-hour pricing test |
| 13 | Charge fractional live batches once on the server | Simulated 14-second batch propagated 402 and sent one chargeable request. Live capture pending |
| 14 | Request end-of-term cancellation for plans and add-ons | Stripe transport verified period-end POSTs for a personal plan, team and add-on. Both end dates preserved. Live webhook pending |
| 15 | Derive renewal term and grant from invoice dates | Annual renewal database test |
| 16 | Defer downgrade until paid renewal and preserve purchased balance | Personal and team database renewals applied pending tiers and rejected duplicate team renewal. Provider webhook pending |
| 17 | Include active seats and credits once | Organization renewal database test |
| 18 | Record funding source and refund it once on failure or cancellation | Member and pool database tests |
| 19 | Cancel provider billing before deleting a team | Simulated Stripe refusal preserved the team. Retry issued DELETE and removed it |
| 20 | Remove refunds triggered by reading active thumbnail work | Enabled Pro account reopened a generating session twice with unchanged balance and status |
| 21 | Allow Pro image and overlay access | Server and desktop entitlement tests |
| 22 | Record affiliate commissions for packs and crypto | Database tests recorded 10% pack and 20% signup commissions. Live settlement pending |
| 23 | Keep borrowed source files when deleting mobile clips | Deletion handler with mocked mobile storage retained source and removed generated build |
| 24 | Persist Studio chunks and offer recovery after interruption | Simulated restart reassembles chunks in order and keeps the draft on disk failure. Device crash pending |
| 25 | Require verified clip excerpts for raw Skill publishing | Desktop handler accepted verified excerpt, blocked original and hash mismatch. Browser excerpt passed |
| 26 | Render exact exports at target resolution | Chrome 1920×1080 canvas preserved adjacent single-pixel black and white edge samples |
| 27 | Store framing and ratio per clip and preserve overrides on preset updates | SQLite two-clip isolation and ownership check |
| 28 | Share intro and outro concatenation across framed multi-cut exports | Rust compiled. FFmpeg synthetic intro, two cuts and outro decoded in the expected color order. Full Tauri render pending |
| 29 | Compare image design timestamps before restoring | Handler chose newer local and newer remote designs in separate simulated sessions |
| 30 | Composite editable text before thumbnail save | Chrome decoded a 1920-pixel PNG and found text pixels on the blank plate |
| 31 | Share managed file cleanup between Projects and Studio | Mock filesystem test preserves editor, shared and external sources and deletes the unused managed video |
| 32 | Distinguish immediate posts from scheduled work and initialize scheduled status | Signed immediate and future personal posts both reached scheduled status, with only one due now. Provider delivery pending |
| 33 | Correct password reset destination | Email link test |
| 34 | Associate reports with signed-in users without requiring wallets | Walletless request test |
| 35 | Hash invitation tokens once during acceptance | Acceptance and replay test |
| 36 | Preserve provider on split VOD jobs | Exercised split download object creation for 28 active and queued parts across seven providers. Network pending |
| 37 | Dispatch auto DVR by platform | Five simulated stream starts dispatched to the corresponding DVR handlers. Live capture pending |
| 38 | Use AVFoundation for iOS portrait composition including imported media | Simulated iOS bridge selected native rendering with and without image/video regions. AVFoundation build and iPhone pending |
| 39 | Allow bounded parallel uploads across projects | Concurrent real FFmpeg workspace test |
| 40 | Existing YouTube command registration confirmed, added client regression | Rust URL tests and mocked desktop progress and frame handoff passed. Live YouTube download pending |
| 41 | Keep profile link form keys consistent | Database update test |
| 42 | Apply interpolated cube LUTs to rendered scenes | Interpolation passed. Real FFmpeg lut3d mapped red to near black with test cube. Integrated Tauri render pending |
| 43 | Apply mask feather and audio effects in playback and export | Mask routing and audio graph passed. Fixed native pitch mix and measured both tones at 3:1. FFmpeg produced echo tails. Reverb approximates preview |
| 44 | Save edited transcript segments as a restorable version | SQLite persisted split, restored original duration, then restored both edited segments. UI pending |
| 45 | Persist and reload uploaded font registry | Fresh module load restores the stored path and registers the font again with mocked Tauri and FontFace |
| 46 | Wire campaign review and participant controls on the active page | Mock UI dispatch passed for four review actions. Database tests verified and rejected submissions before payment |
| 47 | Use the payment record and settle once under lock | Payment, spend and submission database test |
| 48 | Allow platform campaigns without an organization | Platform and ordinary campaign database test |
| 49 | Use existing clipper directory and leaderboard routes | Both directory routes returned 200 for a signed user. Browser display pending |
| 50 | Enforce creator assignments on server and desktop | Signed API test permits assigned creator, denies unassigned detail and isolates a second membership |
| 51 | Apply restriction plug to authenticated pipelines with exact read allowlist | Restricted request test |
| 52 | Exit staff prompts on cancellation before converting input | Cancelled each prompt in five handlers and verified no action was dispatched |
| 53 | Run bounded workers with per-owner limits | Queue saturation passed for five imports, two AI jobs, three simultaneous owners and 20 total jobs |
