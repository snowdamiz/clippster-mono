#!/usr/bin/env bash
# Rebuild the fictional "After Hours" studio footage from source. Only needed to change the footage itself:
# the finished camera files already live in assets/footage. Expect several hours without a GPU.
set -euo pipefail; cd "$(dirname "$0")"; export STUDIO_WORK=${STUDIO_WORK:-$PWD/.work}; W=$STUDIO_WORK; mkdir -p "$W/out" "$W/voice"
CAMS=host,guest,duo,reaction,facecam,facecam2,wide,left,right,overhead,jib,profile,desk,backstage,detail
pip install bpy numpy scipy soundfile librosa kokoro-onnx
[ -d "$W/rocketbox" ] || git clone --depth 1 https://github.com/microsoft/Microsoft-Rocketbox "$W/rocketbox"
[ -f "$W/voice/kokoro.onnx" ] || curl -L -o "$W/voice/kokoro.onnx" https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx
[ -f "$W/voice/voices.bin" ] || curl -L -o "$W/voice/voices.bin" https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin
python3 voice/say.py; python3 voice/mix.py                 # dialogue and per-camera sound
python3 scene/motion.py; python3 scene/face.py             # body and face performance
python3 scene/build.py                                     # set, lights, cast, glTF export
python3 scene/render_plates.py "$W/studio.blend" "$W/out/plates" 1e9 $CAMS,probe base,screen
(cd web && npm install && cp mont.ttf "$W/out/" && node racerun.mjs && node camrun.mjs)   # gameplay, then the 15 cameras
python3 scene/assemble.py                                  # one recording per camera, own start time and sound
