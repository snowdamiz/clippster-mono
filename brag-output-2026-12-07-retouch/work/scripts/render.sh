#!/bin/bash
# Renders the film in two parallel chunks (lossless intermediates), then encodes the delivery MP4.
set -e
cd /home/claude/film
export POSTER_T=${POSTER_T:-22.95}
F=750; HALF=375
python3 scripts/film.py frames 0 $HALF | ffmpeg -y -loglevel error -f rawvideo -pix_fmt rgb24 -s 1920x1080 -r 30 -i - -c:v ffv1 -level 3 work/part0.mkv &
python3 scripts/film.py frames $HALF $F | ffmpeg -y -loglevel error -f rawvideo -pix_fmt rgb24 -s 1920x1080 -r 30 -i - -c:v ffv1 -level 3 work/part1.mkv &
wait
printf "file 'part0.mkv'\nfile 'part1.mkv'\n" > work/parts.txt
ffmpeg -y -loglevel error -f concat -safe 0 -i work/parts.txt -i work/score.wav \
  -map 0:v -map 1:a -c:v libx264 -preset veryfast -crf 16 -pix_fmt yuv420p -profile:v high -movflags +faststart \
  -af "loudnorm=I=-16:TP=-1.5:LRA=11" -c:a aac -b:a 192k -ar 48000 -t 25 out/brag.mp4
