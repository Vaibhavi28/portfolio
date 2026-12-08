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
if [[ -d "$RAW/stage-2x" ]] && [[ $(find "$RAW/stage-2x" -name '*.png' | wc -l) -eq $(ffprobe -v error -count_frames -show_entries stream=nb_read_frames -of csv=p=0 "$TMP/stage.mkv") ]]; then
  # Sharpened frames from scripts/upscale/run.sh: deliver at 1080p.
  echo "  using upscaled frames from $RAW/stage-2x"
  SRC=(-framerate 24 -start_number 1 -i "$RAW/stage-2x/%04d.png")
  DVF="scale=-2:1080:flags=lanczos"
  MVF="crop=ih*9/16:ih,scale=-2:1080:flags=lanczos"
  Q=72
else
  SRC=(-i "$TMP/stage.mkv")
  DVF="null"
  MVF="crop=ih*9/16:ih"
  Q=80
fi
"${FF[@]}" "${SRC[@]}" -vf "$DVF" -c:v libwebp -quality "$Q" -compression_level 6 "$OUT/stage/d/%04d.webp"
"${FF[@]}" "${SRC[@]}" -vf "$MVF" -c:v libwebp -quality "$Q" -compression_level 6 "$OUT/stage/m/%04d.webp"
# AVIF copies (preferred by the site when the browser supports them). Encoded from the
# lossless source, not from the WebP, so there's no second generation of compression loss.
if [[ -d "$RAW/stage-2x" ]]; then
  python3 -I scripts/encode_avif_from_src.py "$RAW/stage-2x" "$OUT/stage" 45
fi
COUNT=$(find "$OUT/stage/d" -name '*.webp' | wc -l)
read -r DW DH < <(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0:s=x "$OUT/stage/d/0001.webp" | tr x ' ')
read -r MW MH < <(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0:s=x "$OUT/stage/m/0001.webp" | tr x ' ')
INTRO=$(ffprobe -v error -count_frames -select_streams v:0 -show_entries stream=nb_read_frames -of csv=p=0 "$RAW/intro.mp4")
printf '{\n  "count": %d,\n  "intro": %d,\n  "desktop": { "width": %d, "height": %d },\n  "mobile": { "width": %d, "height": %d }\n}\n' \
  "$COUNT" "$INTRO" "$DW" "$DH" "$MW" "$MH" > src/stage.json
# The resume backdrop is the sequence's last frame, so the hand-off is pixel-identical.
LAST=$(printf '%04d' "$COUNT")
cp "$OUT/stage/d/$LAST.webp" "$OUT/dojo-backdrop.webp"
cp "$OUT/stage/m/$LAST.webp" "$OUT/dojo-backdrop-mobile.webp"
if [[ -f "$OUT/stage/d/$LAST.avif" ]]; then
  cp "$OUT/stage/d/$LAST.avif" "$OUT/dojo-backdrop.avif"
  cp "$OUT/stage/m/$LAST.avif" "$OUT/dojo-backdrop-mobile.avif"
fi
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
