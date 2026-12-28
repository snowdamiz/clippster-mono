# Clippster VOD Automation launch film

39 s, 1920×1080, 60 fps, H.264 + AAC. Finished files are in `renders/`; post text is in `captions.md`.

## Edit and render
Needs Node 22, ffmpeg and Google Chrome.

    npm install
    npx hyperframes preview .                 # scrub it
    node scripts/still.mjs out.jpg 5,16,21    # quick stills
    npx hyperframes check .
    npx hyperframes render . --fps 60 --crf 13 -o renders/master.mp4
    node scripts/thumbnail.mjs renders/Clippster-VOD-Automation-Thumbnail.png

On Windows set `CHROME` to your chrome.exe for the two scripts.

- `compositions/film.js`: all timing, camera and type, in film seconds.
- `scripts/score.py`: the original score and effects (Python with numpy and scipy).
- `source/snapshots/`: the real components' DOM. `python scripts/bake.py` turns it into `compositions/ui.js` and `ui.css`.
- `source/harness/`: how it was captured. Copy its contents into a **copy** of `client/`, add the images its fixtures name to `public/media/`, start Vite with `vite.film.config.ts`, then run `capture.py` (its paths point at the original workspace, so adjust them).

## Rights
Score: original, no credit needed. Interface sounds: Kenney (CC0). Inter, Inter Display and JetBrains Mono: SIL OFL. Icons: Lucide (ISC). GSAP: standard no-charge licence. Workflow: Brag (MIT).
