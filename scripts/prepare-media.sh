#!/usr/bin/env bash
# Turns the raw clips in raw/ into web-ready files in public/media/.
# Needs ffmpeg 6+. Raw files are git-ignored; only the outputs are committed.
#
# Expected raw/ files:
#   intro.mp4 transition.mp4 idle.mp4 point.mp4 halfdraw.mp4 nod.mp4 404.mp4 ambient.mp4
set -euo pipefail

RAW=${1:-raw}
OUT=public/media
mkdir -p "$OUT"

need() { [[ -f "$RAW/$1" ]] || { echo "missing $RAW/$1" >&2; exit 1; }; }
for f in intro.mp4 transition.mp4 idle.mp4 point.mp4 halfdraw.mp4 nod.mp4 404.mp4 ambient.mp4; do need "$f"; done

FF=(ffmpeg -hide_banner -loglevel error -y)
# Common H.264 settings: baseline-friendly, no audio, metadata scrubbed, moov atom up front.
H264=(-c:v libx264 -pix_fmt yuv420p -profile:v high -an -map_metadata -1 -movflags +faststart)
PHONE_CROP="crop=ih*9/16:ih"

echo "stage frames (intro + transition as one image sequence)"
# Scroll-scrubbing an <video> stutters and needs heavy all-intra compression. Instead the
# intro and transition become one numbered WebP sequence painted on a canvas.
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
"${FF[@]}" -i "$RAW/intro.mp4" -i "$RAW/transition.mp4" \
  -filter_complex "[0:v]setsar=1[a];[1:v]setsar=1[b];[a][b]concat=n=2:v=1:a=0[v]" -map "[v]" \
  -c:v ffv1 "$TMP/stage.mkv"
rm -rf "$OUT/stage"
mkdir -p "$OUT/stage/d" "$OUT/stage/m"
"${FF[@]}" -i "$TMP/stage.mkv" -c:v libwebp -quality 80 -compression_level 6 "$OUT/stage/d/%04d.webp"
"${FF[@]}" -i "$TMP/stage.mkv" -vf "crop=ih*9/16:ih" -c:v libwebp -quality 80 -compression_level 6 "$OUT/stage/m/%04d.webp"
COUNT=$(find "$OUT/stage/d" -name '*.webp' | wc -l)
read -r DW DH < <(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0:s=x "$TMP/stage.mkv" | tr x ' ')
MW=$(( DH * 9 / 16 ))
INTRO=$(ffprobe -v error -count_frames -select_streams v:0 -show_entries stream=nb_read_frames -of csv=p=0 "$RAW/intro.mp4")
printf '{\n  "count": %d,\n  "intro": %d,\n  "desktop": { "width": %d, "height": %d },\n  "mobile": { "width": %d, "height": %d }\n}\n' \
  "$COUNT" "$INTRO" "$DW" "$DH" "$MW" "$DH" > src/stage.json
# The resume backdrop is the sequence's last frame, so the hand-off is pixel-identical.
LAST=$(printf '%04d' "$COUNT")
cp "$OUT/stage/d/$LAST.webp" "$OUT/dojo-backdrop.webp"
cp "$OUT/stage/m/$LAST.webp" "$OUT/dojo-backdrop-mobile.webp"
cp "$OUT/stage/d/0001.webp" "$OUT/intro-poster.webp"
cp "$OUT/stage/m/0001.webp" "$OUT/intro-mobile-poster.webp"

echo "avatar clips"
for c in idle point halfdraw nod; do
  "${FF[@]}" -i "$RAW/$c.mp4" -vf "scale=-2:1112" "${H264[@]}" -crf 19 -preset slow "$OUT/avatar-$c.mp4"
done
"${FF[@]}" -i "$RAW/404.mp4" -vf "scale=-2:1112" "${H264[@]}" -crf 20 -preset slow "$OUT/avatar-404.mp4"

echo "ambient loop"
"${FF[@]}" -i "$RAW/ambient.mp4" -vf "scale=-2:'min(ih,1080)'" "${H264[@]}" -crf 20 -preset slow "$OUT/ambient-desktop.mp4"
"${FF[@]}" -i "$RAW/ambient.mp4" -vf "$PHONE_CROP" "${H264[@]}" -crf 21 -preset slow "$OUT/ambient-mobile.mp4"

echo "stills"
"${FF[@]}" -i "$OUT/avatar-idle.mp4" -frames:v 1 -c:v libwebp -quality 80 "$OUT/avatar-poster.webp"
"${FF[@]}" -i "$OUT/ambient-desktop.mp4" -frames:v 1 -c:v libwebp -quality 80 "$OUT/ambient-poster.webp"
# Social card from the intro's last frame (front-facing).
"${FF[@]}" -sseof -0.1 -i "$RAW/intro.mp4" -frames:v 1 -vf "scale=1200:630:force_original_aspect_ratio=increase,crop=1200:630" -q:v 3 "$OUT/og.jpg"

du -ch "$OUT"/* | tail -1
