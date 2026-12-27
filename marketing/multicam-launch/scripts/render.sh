#!/usr/bin/env bash
# usage: scripts/render.sh [draft|4k|1080p|vertical|all]   (1080p is made from the 4K master, so run 4k first)
set -euo pipefail; cd "$(dirname "$0")/.."; mkdir -p renders previews
export HYPERFRAMES_NO_TELEMETRY=1; HF=${HF:-npx hyperframes}; A=assets/music/clippster-multicam-mix.wav
color="-color_primaries bt709 -color_trc bt709 -colorspace bt709 -color_range tv"
film(){ $HF render . --fps 60 --no-browser-gpu "$@"; }
mux(){ ffmpeg -y -v error -i "$1" -i $A -map 0:v -map 1:a "${@:3}" -c:v libx264 -preset "${X264:-slow}" -profile:v high -pix_fmt yuv420p -g 120 $color -af apad -t 40 -c:a aac -b:a 320k -ar 48000 -movflags +faststart "$2"; }
hd="-crf 17 -maxrate 24M -bufsize 48M -level 4.2"; out=renders/Clippster-Multicam-Launch
case ${1:-all} in
 draft) film --crf 18 -w "${W:-2}" -o previews/draft.mp4;;
 4k) film --resolution 4k --crf 13 -w "${W:-1}" -o previews/master-4k.mp4; mux previews/master-4k.mp4 $out-4K.mp4 -crf 16 -maxrate 90M -bufsize 180M -level 5.2;;
 1080p) mux previews/master-4k.mp4 $out-1080p.mp4 -vf scale=1920:1080:flags=lanczos $hd;;
 vertical) film -c vertical.html --crf 13 -w "${W:-2}" -o previews/master-vertical.mp4; mux previews/master-vertical.mp4 $out-Vertical.mp4 $hd;;
 all) for t in 4k 1080p vertical; do bash "$0" $t; done;;
esac
