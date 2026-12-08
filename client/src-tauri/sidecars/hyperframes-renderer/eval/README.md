# AI video eval

A free, local scorecard for exported AI videos. It uses only ffmpeg: no browser, no server, no credits.
Use it to check whether a prompt or code change made the AI video creator better or worse.

## Score one or more videos

```sh
npm run eval -- my-export.mp4
npm run eval -- a.mp4 b.mp4 --reference brag.mp4 --duration 16 --json scores.json
```

## Run the suite

1. In the app, make each case in `cases.json` with its media, format, music setting and request
   (`flow: "plan"` means plan in chat first; `flow: "build"` means type the request and press Build).
2. Export each one as `<outputs>/<case id>.mp4`. Put the reference film there too as `brag.mp4`.
3. Run `npm run eval -- --suite --outputs <outputs> --label "what changed"`.

This writes `<outputs>/scorecard.md` and appends to `<outputs>/history.jsonl`. Each run is compared
with the previous one, so you can see which cases moved.

## What it measures

| Check | Rule |
| --- | --- |
| Washed out | Frame mean ≥ 150, σ ≤ 35 and ≥ 40 brighter than the 4 s around it, for ≥ 0.25 s (error) |
| Blank | White (≥ 245) or black (≤ 8) and flat, for ≥ 0.3 s, ignoring 0.5 s fades at the ends (error) |
| Still | Nothing changes for ≥ 2 s; a final hold of up to 3 s is allowed (warning) |
| Pacing | Hard cuts and flashes, median and longest shot, shots under 0.4 s (warning) |
| Duration | More than 10% (and at least 1 s) away from the requested length (warning) |
| Loudness | Integrated LUFS outside −18…−12 (warning) or −22…−9 (error); true peak above −1 dBFS (warning) |
| Silence | Gaps under −50 dB longer than 1 s, except a final ring-out (warning) |
| Beat sync | Share of cuts within 2 frames of a detected beat; under 50% is a warning |
| Case expectations | `format`, `music`, `on-beat` (≥ 60%), `audible` |

Score = 100 − 15 per error − 5 per warning.

Cut detection works from pixels, so animated scene transitions can shift or add a cut. Treat
"cuts on beat" as a trend across runs rather than an exact count.
