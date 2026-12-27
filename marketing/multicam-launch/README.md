# Clippster Multicam launch film

A 40-second product film for the Multicam Video Editor. Every interface shot is the real editor from `client/src`, running with its own components, styles, stores and commands.

| File in `renders/` | Format |
| --- | --- |
| `Clippster-Multicam-Launch-4K.mp4` | 3840×2160, 60 fps, H.264 + AAC |
| `Clippster-Multicam-Launch-1080p.mp4` | 1920×1080, 60 fps |
| `Clippster-Multicam-Launch-Vertical.mp4` | 1080×1920, 60 fps, laid out separately for phones |
| `Clippster-Multicam-Launch-Thumbnail.png` | 3840×2160 |
| `Clippster-Multicam-Launch-Contact-Sheet.jpg` | One frame from every second |

The post text is in `SOCIAL.md`. Sources and licences are in `licenses/README.md`. **The music needs a credit line in every post.**

## Rebuild it

You need Node 22, Python 3.10+, ffmpeg, Bash (Git Bash or WSL on Windows) and Google Chrome. Playwright's bundled Chromium can't play the H.264 clips, so point the scripts at Chrome:

```bash
cd marketing/multicam-launch
npm install
pip install numpy
export PUPPETEER_EXECUTABLE_PATH="/usr/bin/google-chrome"   # Windows: "C:/Program Files/Google/Chrome/Application/chrome.exe"
bash scripts/render.sh all        # 4K, 1080p, then vertical
node scripts/thumbnail.mjs
bash scripts/contact-sheet.sh
```

The 4K render needs about 4 GB of free memory for each browser. It uses one by default; set `W=2` or more on a bigger machine. For a quick look, use `bash scripts/render.sh draft`, or check single moments with `node scripts/still.mjs index.html out.jpg 5,10,21`.

### Change the edit
Timing, camera moves and titles for both layouts are in `compositions/film.js`; styles are in `film.css`. After changing which clips are used or when, run `node scripts/bake.mjs`.

### Change the music or effects
Edit `scripts/mix.py`, then run `python3 scripts/mix.py`. It masters to about -14 LUFS with peaks below -1 dBTP.

### Record the editor again
Run this after the product's interface changes. The client's dependencies must be installed first (`client/node_modules`).

```bash
npm run capture        # records three takes into assets/ui
npm run film           # turns the takes into clips, renders the finished cut, rebuilds the mix and pages
bash scripts/render.sh all
```

### Rebuild the footage
`bash studio/build.sh` regenerates the "After Hours" studio, the game and all 16 cameras. Only do this to change the footage: it needs several GB of downloads and takes hours without a GPU. The scripts were given portable paths after the footage was made, and this one-step version has not been run from start to finish.

## How the interface was recorded

`capture/main.ts` mounts the production title bar and editor. `capture/boundary.js` replaces only what the desktop shell normally provides: files, pickers, sign-in, the database and window controls. `capture/editor-driver.mjs` answers the native media calls with ffmpeg, using the same filter graph as `client/src-tauri/src/multicam.rs`. No file under `client/` is changed.

The takes click the real controls. Sequence creation, waveform matching, live switching, cuts, AI Director's analysis and its 8 suggested shots are all the editor's own results.

What the film adds or simplifies:

- The enlarged waveforms, camera keys, titles and pointer are motion graphics on top of the interface.
- AI Director's analysis took 27 seconds. The film shortens it and says so on screen.
- The four-camera sync scene shows the automatic result untouched. In the six- and sixteen-camera projects, two facecam angles came back as "Check manually" and were typed in by hand, and other angles were corrected by one frame. Both happened off camera; the capture script prints each correction.
- The interface was captured in a browser on a machine without a GPU, so the film doesn't measure preview speed.
- The finished-video shots were rendered with ffmpeg from the original camera files, using the cuts AI Director applied and the same method as `multicam_export.rs`. The packaged desktop app's exporter was not run.
