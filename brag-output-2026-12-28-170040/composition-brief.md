# Composition brief

Hyperframes 0.10.80 project in `composition/`. `index.html` places eight scene files and the `clock.html` overlay. Media paths are relative.

- **Look.** Canvas `#0a0c10`, white Inter 600 titles, JetBrains Mono timecode, amber playhead. No other recurring graphic.
- **Camera.** `pose(u,v,scale,x,y)` puts a point of the 1440x900 app at a point on screen. Moves lead the cursor, settle before a click and hold on the result. Blur only during movement.
- **Transitions.** Scrub wipe at 2.80, 8.80, 33.80 and 38.80 s (0.42 s). Preview-to-full-frame moves at 1.20, 19.62, 22.02 and 26.98 s. Hard cuts on sound at 20.73, 28.00 and 32.05 s.
- **Media.** `ui-*.mp4` are captures of the real app components. `recap-open`, `cut1-*`, `before`, `after`, `replay`, `export-wide` are excerpts of the demo edit rendered from the app's own compiled documents. `raw-start` is an untouched source clip.
- **Audio.** One WAV per narration line, plus `score-ducked`, `demo-clip-sound` and `ui-sounds`. `score-original.wav` is the unducked score.

To edit: change the HTML in `composition/compositions/`, then run `npx hyperframes check` and `npx hyperframes render` in `composition/`. `work/scripts/build.py` regenerates those files and overwrites hand edits.
