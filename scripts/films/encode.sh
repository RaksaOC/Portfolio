#!/bin/zsh
# encode.sh <framesdir> <outbase> <width>  →  <outbase>.mp4 and <outbase>.webp (its poster)
# The page decodes the film itself, frame by frame (src/components/background/filmPlayer.js), so:
#   - H.264 (decoded in hardware everywhere), no B-frames: frames come out in the order they are stored
#   - a keyframe every 12 frames: any frame is at most 11 decodes away, scrolling back as well as forth
#   - at most 1.5 Mbit/s: a detailed world (Angkor's stone) stays under ~8 MB
#   - the moov atom first: the frame index arrives before the frames and they stream in, top of the page first
set -e
in=$1 out=$2 w=${3:-780}
ffmpeg -v error -y -framerate 30 -i "$in/f%04d.jpg" -vf "scale=$w:-2:flags=lanczos,format=yuv420p" -an \
  -c:v libx264 -preset slow -crf ${CRF:-26} -maxrate 1500k -bufsize 3000k -profile:v high -level 4.0 -g 12 -keyint_min 12 -sc_threshold 0 -bf 0 \
  -movflags +faststart "$out.mp4"
# poster: the frame the page opens on (FILM_LAG in Background.vue)
ffmpeg -v error -y -i "$in/f0008.jpg" -vf "scale=$w:-2:flags=lanczos" "$out.poster.png"
cwebp -quiet -q 70 "$out.poster.png" -o "$out.webp" && rm "$out.poster.png"
ls -l "$out".* | awk '{print $5, $9}'
