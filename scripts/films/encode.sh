#!/bin/zsh
# encode.sh <framesdir> <outbase>  →  <outbase>.av1.mp4, <outbase>.mp4, <outbase>.webp
# A seamless loop: frames 30..299, with the last second cross-faded into frames 0..29.
set -e
in=$1 out=$2
loop='[0:v]settb=1/30,fps=30[main];[1:v]trim=end_frame=30,setpts=PTS-STARTPTS,settb=1/30,fps=30[head];[main][head]xfade=transition=fade:duration=1:offset=8,scale=720:-2:flags=lanczos,format=yuv420p'
ins=(-framerate 30 -start_number 30 -i "$in/f%04d.jpg" -framerate 30 -i "$in/f%04d.jpg")
ffmpeg -v error -y "${ins[@]}" -filter_complex "$loop" -an \
  -c:v libx264 -preset veryslow -crf 30 -maxrate 1100k -bufsize 2200k -profile:v high -g 60 -movflags +faststart "$out.mp4"
ffmpeg -v error -y "${ins[@]}" -filter_complex "$loop" -an \
  -c:v libsvtav1 -preset 4 -crf 46 -g 60 -svtav1-params tune=0:mbr=750 -movflags +faststart "$out.av1.mp4"
# poster: the loop's first frame (frame 30)
ffmpeg -v error -y -i "$in/f0030.jpg" -vf scale=540:-2:flags=lanczos "$out.poster.png" && cwebp -quiet -q 62 "$out.poster.png" -o "$out.webp" && rm "$out.poster.png"
ls -l "$out".* | awk '{print $5, $9}'
