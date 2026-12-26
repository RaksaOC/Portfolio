#!/bin/zsh
# encode.sh <framesdir> <outbase> <width>  →  <outbase>.mp4 and <outbase>.webp (its poster)
# The page decodes the film itself, frame by frame (src/components/background/filmPlayer.js), so:
#   - H.264 (decoded in hardware everywhere), no B-frames: frames come out in the order they are stored
#   - a keyframe every 12 frames: any frame is at most 11 decodes away, scrolling back as well as forth
#   - constant quality (CRF), with a ceiling: 16-22 MB a film
#   - <outbase>.json: the journey step of each frame (record.mjs)
#   - the moov atom first: the frame index arrives before the frames and they stream in, top of the page first
set -e
in=$1 out=$2 w=${3:-780}
rate=${RATE:-$([ $w -gt 1000 ] && echo 2000 || echo 1500)} # kbit/s
ffmpeg -v error -y -framerate 30 -i "$in/f%04d.jpg" -vf "scale=$w:-2:flags=lanczos,format=yuv420p" -an \
  -c:v libx264 -preset slow -crf ${CRF:-23} -maxrate ${rate}k -bufsize $((rate * 2))k -profile:v high -level 4.0 -g 12 -keyint_min 12 -sc_threshold 0 -bf 0 \
  -movflags +faststart "$out.mp4"
cp "$in/steps.json" "$out.json"
# poster: the frame the page opens on (step 8: FILM_LAG in Background.vue)
poster=$(python3 -c 'import json,sys; s=json.load(open(sys.argv[1])); print("f%04d.jpg" % min(range(len(s)), key=lambda i: abs(s[i]-8)))' "$in/steps.json")
ffmpeg -v error -y -i "$in/$poster" -vf "scale=$w:-2:flags=lanczos" "$out.poster.png"
cwebp -quiet -q 70 "$out.poster.png" -o "$out.webp" && rm "$out.poster.png"
ls -l "$out".* | awk '{print $5, $9}'
