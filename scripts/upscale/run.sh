#!/usr/bin/env bash
# Optional: sharpen the intro + transition 2x with Real-ESRGAN's anime-video model, on CPU.
# Writes raw/stage-2x/NNNN.png; prepare-media.sh uses them automatically when present.
# Needs: python3 with numpy, pillow, onnx, onnxruntime (pip install numpy pillow onnx onnxruntime).
# ~8 s/frame on 2 cores; safe to stop and re-run (finished frames are skipped).
set -euo pipefail
RAW=${1:-raw}
WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT
WEIGHTS="$RAW/.cache/realesr-animevideov3.pth"
SHA=b8a8376811077954d82ca3fcf476f1ac3da3e8a68a4f4d71363008000a18b75d
mkdir -p "$RAW/.cache" "$RAW/stage-src" "$RAW/stage-2x"
if [[ ! -f "$WEIGHTS" ]]; then
  curl -fsSL -o "$WEIGHTS" https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.5.0/realesr-animevideov3.pth
fi
echo "$SHA  $WEIGHTS" | sha256sum -c --quiet
python3 -I scripts/upscale/build_onnx.py "$WEIGHTS" "$WORK/model.onnx"
if [[ -z "$(ls -A "$RAW/stage-src")" ]]; then
  ffmpeg -hide_banner -loglevel error -y -i "$RAW/intro.mp4" -i "$RAW/transition.mp4" \
    -filter_complex "[0:v]setsar=1[a];[1:v]setsar=1[b];[a][b]concat=n=2:v=1:a=0[v]" -map "[v]" \
    -start_number 1 "$RAW/stage-src/%04d.png"
fi
python3 -I scripts/upscale/upscale.py "$WORK/model.onnx" "$RAW/stage-src" "$RAW/stage-2x"
