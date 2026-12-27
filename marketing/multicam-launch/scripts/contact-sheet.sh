#!/usr/bin/env bash
# One frame from every second of the finished 1080p film.
set -euo pipefail; cd "$(dirname "$0")/.."
ffmpeg -y -v error -i renders/Clippster-Multicam-Launch-1080p.mp4 -vf "select='eq(mod(n,60),44)',scale=640:-1:flags=lanczos,tile=6x7:padding=12:margin=24:color=0x07090c" -frames:v 1 -q:v 2 renders/Clippster-Multicam-Launch-Contact-Sheet.jpg
