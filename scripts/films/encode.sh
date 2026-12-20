#!/bin/zsh
# encode2.sh <framesdir> <outbase> <width>  →  <outbase>.mp4 (scrubbable: a keyframe every 12 frames) and <outbase>.webp
# The film is scrubbed with the scroll (Background.vue), so every seek must land fast: short GOPs, H.264 (decoded in
# hardware everywhere), moov atom first so it streams.
set -e
in=$1 out=$2 w=${3:-576}
ffmpeg -v error -y -framerate 30 -i "$in/f%04d.jpg" -vf "scale=$w:-2:flags=lanczos,format=yuv420p" -an \
  -c:v libx264 -preset slow -crf ${CRF:-32} -maxrate 1800k -bufsize 3600k -profile:v high -g 12 -keyint_min 12 -sc_threshold 0 -bf 2 \
  -movflags +faststart "$out.mp4"
# poster: the frame the page opens on (FILM_LAG in Background.vue)
ffmpeg -v error -y -i "$in/f0008.jpg" -vf "scale=$w:-2:flags=lanczos" "$out.poster.png"
cwebp -quiet -q 62 "$out.poster.png" -o "$out.webp" && rm "$out.poster.png"
ls -l "$out".* | awk '{print $5, $9}'
