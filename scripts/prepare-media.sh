#!/usr/bin/env bash
# Turns the raw clips in raw/ into web-ready files in public/media/.
# Needs ffmpeg 6+. Raw files are git-ignored; only the outputs are committed.
#
# Expected raw/ files:
#   intro.mp4 transition.mp4 idle.mp4 point.mp4 halfdraw.mp4 nod.mp4 404.mp4 ambient.mp4 backdrop.png
set -euo pipefail

RAW=${1:-raw}
OUT=public/media
mkdir -p "$OUT"

need() { [[ -f "$RAW/$1" ]] || { echo "missing $RAW/$1" >&2; exit 1; }; }
for f in intro.mp4 transition.mp4 idle.mp4 point.mp4 halfdraw.mp4 nod.mp4 404.mp4 ambient.mp4 backdrop.png; do need "$f"; done

FF=(ffmpeg -hide_banner -loglevel error -y)
# Common H.264 settings: baseline-friendly, no audio, metadata scrubbed, moov atom up front.
H264=(-c:v libx264 -pix_fmt yuv420p -profile:v high -an -map_metadata -1 -movflags +faststart)
# Scrubbed clips: every frame a keyframe so seeking backwards is instant.
SCRUB=(-g 1 -keyint_min 1 -sc_threshold 0 -bf 0)
PHONE_CROP="crop=ih*9/16:ih,scale=-2:1280"

echo "intro + transition (all-intra)"
"${FF[@]}" -i "$RAW/intro.mp4" -vf "scale=-2:'min(ih,1080)'" "${H264[@]}" "${SCRUB[@]}" -crf 28 -preset veryfast "$OUT/intro-desktop.mp4"
"${FF[@]}" -i "$RAW/intro.mp4" -vf "$PHONE_CROP" "${H264[@]}" "${SCRUB[@]}" -crf 28 -preset veryfast "$OUT/intro-mobile.mp4"
"${FF[@]}" -i "$RAW/transition.mp4" -vf "scale=-2:'min(ih,1080)'" "${H264[@]}" "${SCRUB[@]}" -crf 28 -preset veryfast "$OUT/transition-desktop.mp4"
"${FF[@]}" -i "$RAW/transition.mp4" -vf "$PHONE_CROP" "${H264[@]}" "${SCRUB[@]}" -crf 28 -preset veryfast "$OUT/transition-mobile.mp4"

echo "avatar clips"
for c in idle point halfdraw nod; do
  "${FF[@]}" -i "$RAW/$c.mp4" -vf "scale=-2:1112" "${H264[@]}" -crf 24 -preset veryfast "$OUT/avatar-$c.mp4"
done
"${FF[@]}" -i "$RAW/404.mp4" -vf "scale=-2:1112" "${H264[@]}" -crf 26 -preset veryfast "$OUT/avatar-404.mp4"

echo "ambient loop"
"${FF[@]}" -i "$RAW/ambient.mp4" -vf "scale=-2:'min(ih,1080)'" "${H264[@]}" -crf 27 -preset veryfast "$OUT/ambient-desktop.mp4"
"${FF[@]}" -i "$RAW/ambient.mp4" -vf "$PHONE_CROP" "${H264[@]}" -crf 28 -preset veryfast "$OUT/ambient-mobile.mp4"

echo "stills"
"${FF[@]}" -i "$RAW/backdrop.png" -vf "scale='min(2400,iw)':-2" -c:v libwebp -quality 78 "$OUT/dojo-backdrop.webp"
"${FF[@]}" -i "$OUT/intro-desktop.mp4" -frames:v 1 -c:v libwebp -quality 80 "$OUT/intro-poster.webp"
"${FF[@]}" -i "$OUT/intro-mobile.mp4" -frames:v 1 -c:v libwebp -quality 80 "$OUT/intro-mobile-poster.webp"
"${FF[@]}" -i "$OUT/avatar-idle.mp4" -frames:v 1 -c:v libwebp -quality 80 "$OUT/avatar-poster.webp"
"${FF[@]}" -i "$OUT/ambient-desktop.mp4" -frames:v 1 -c:v libwebp -quality 80 "$OUT/ambient-poster.webp"
# Social card from the intro's last frame (front-facing).
"${FF[@]}" -sseof -0.1 -i "$RAW/intro.mp4" -frames:v 1 -vf "scale=1200:630:force_original_aspect_ratio=increase,crop=1200:630" -q:v 3 "$OUT/og.jpg"

du -ch "$OUT"/* | tail -1
