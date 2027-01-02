// Background music: one looping track per theme (look), crossfaded when the theme changes.
// Each theme declares its track in its index.ts (`music: { src, title, credit?, visual? }`, the file sits
// next to it as music.m4a). Most are by Kevin MacLeod (incompetech.com), licensed CC BY 4.0; a theme with
// another source sets `music.credit`. Credited under the volume slider (MusicToggle.vue).
//
// Browsers block sound until the visitor interacts with the page, so playback starts on the first
// click / tap / key press. Nothing plays during the reload intro; the theme's song fades in once it lands.
// Mute, volume and the on/off switch are remembered per visitor.
//
// Every track goes through Web Audio; themes whose 3D background dances to the music read its analyser with
// sampleAudio() once per frame. The volume is applied before the analyser, so the visuals shrink with the
// volume slider and go still when muted.
import { reactive, watch } from 'vue'
import { prefs, intro } from '../state/prefs'
import { findLook } from '../themes'

// Who made a track, for the line under the volume slider (default: Kevin MacLeod, CC BY 4.0)
const KEVIN = { artist: 'Kevin MacLeod', href: 'https://incompetech.com', note: 'Kevin MacLeod (incompetech.com) · CC BY 4.0' }
export const trackFor = (id: string) => findLook(id).music
export const creditFor = (id: string) => trackFor(id).credit || KEVIN

/** A track playing, with its way to the speakers and the fade it is in the middle of. */
type Player = HTMLAudioElement & { _gain?: GainNode; _src?: MediaElementAudioSourceNode; _fade?: number }

const FADE_MS = 900
// Master level: a faint background, never more. The tracks are mastered up to 20 dB apart, so each is levelled by its own
// measured loudness (LUFS, `ffmpeg -af ebur128`): with the slider at 100% every one of them plays at QUIET, about a sixth of
// how loud music normally is with the speakers all the way up; the slider only goes down from there.
const QUIET = -31
const LOUDNESS: Record<string, number> = {
  '': -27.0,
  angkor: -7.5,
  atomic: -11.5,
  'brass-works': -16.6,
  clay: -19.9,
  cyberpunk: -15.5,
  'deep-lab': -17.6,
  'deep-ocean': -13.6,
  desert: -22.6,
  frosted: -11.5,
  futuristic: -20.0,
  gallery: -19.0,
  greek: -22.6,
  interstellar: -20.3,
  japan: -19.0,
  machined: -18.4,
  nature: -18.9,
  'neon-poster': -16.0,
  'neon-terminal': -16.8,
  'night-session': -11.3,
  'open-house': -15.9,
  orbit: -20.1,
  'pop-block': -8.7,
  'reading-room': -20.2,
  retro: -12.3,
  volcano: -8.7,
}
const topGain = (id: string) => 10 ** ((QUIET - (LOUDNESS[id] ?? -14)) / 20)
const outVolume = () => music.volume * topGain(current?.id!)
// Volume goes through a Web Audio gain: iPhones and iPads ignore `audio.volume` and would play at full level
const setLevel = (el: Player, v: number) => {
  if (el._gain) el._gain.gain.value = v
  else el.volume = Math.min(1, v)
}
const level = (el: Player) => (el._gain ? el._gain.gain.value : el.volume)

const read = (key: string) => {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
const write = (key: string, v: string) => {
  try {
    localStorage.setItem(key, v)
  } catch {
    /* storage blocked */
  }
}
const readVolume = () => {
  const v = Number(read('musicVolume'))
  return read('musicVolume') !== null && v >= 0 && v <= 1 ? v : 0.5
}

// enabled: the "Play music" switch (off = no music and no music button at all; back on from Settings)
// muted: the quick mute on the button. volume: 0..1 from the hover slider.
// playing: sound is actually coming out (false while waiting for the first interaction)
export const music = reactive({
  enabled: read('musicEnabled') !== 'off',
  muted: read('music') === 'off',
  volume: readVolume(),
  playing: false,
  title: '',
})

let current: { el: Player; id: string } | null = null // { el, id }
let unlocked = false // the visitor has interacted, so play() is allowed

/* ---------- the way to the speakers: gain (volume), then the analyser the music-reactive backgrounds read ---------- */
let actx: AudioContext | null = null
let analyser: AnalyserNode | null = null
let spec: Float32Array<ArrayBuffer> | null = null // dB per frequency bin
let wave: Float32Array<ArrayBuffer> | null = null // time-domain samples
/** Per-frame audio reading: bands[] 0..1 (low → high, linear amplitude), level 0..1 (loudness), bass 0..1 */
export const audio = { bands: new Float32Array(32), level: 0, bass: 0, live: false }

function analyse(el: Player) {
  if (el._src) return
  try {
    if (!actx) {
      actx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)()
      analyser = actx.createAnalyser()
      analyser.fftSize = 1024
      analyser.smoothingTimeConstant = 0.78
      analyser.connect(actx.destination)
      spec = new Float32Array(analyser.frequencyBinCount)
      wave = new Float32Array(analyser.fftSize)
    }
    el._src = actx.createMediaElementSource(el)
    const gain = actx.createGain()
    gain.gain.value = 0
    el._src.connect(gain)
    gain.connect(analyser!)
    el.volume = 1
    el._gain = gain
  } catch {
    /* no Web Audio: the background keeps its idle animation */
  }
}

/** Fill `audio` from the analyser. Bands are spread logarithmically (more resolution in the bass). */
export function sampleAudio() {
  const on = !!(analyser && current?.el._src && music.playing && !current.el.paused)
  audio.live = on
  if (!on) {
    // ease back down to silence
    for (let i = 0; i < audio.bands.length; i++) audio.bands[i] *= 0.9
    audio.level *= 0.9
    audio.bass *= 0.9
    return audio
  }
  const top = topGain(current!.id)
  analyser!.getFloatFrequencyData(spec!)
  analyser!.getFloatTimeDomainData(wave!)
  const N = audio.bands.length
  const bins: number = spec!.length
  const lo = 2,
    hi = Math.floor(bins * 0.7) // ~40 Hz .. ~15 kHz
  for (let b = 0; b < N; b++) {
    const a = Math.floor(lo * Math.pow(hi / lo, b / N))
    const z = Math.max(a + 1, Math.floor(lo * Math.pow(hi / lo, (b + 1) / N)))
    let sum = 0
    for (let k = a; k < z; k++) sum += Math.pow(10, spec![k] / 20) // dB → linear amplitude
    // higher bands carry less energy: tilt them up so the whole row moves
    const amp = (sum / (z - a) / top) * (1 + b * 0.22) * 3.2
    audio.bands[b] = Math.min(1, Math.sqrt(amp))
  }
  let rms = 0
  for (let i = 0; i < wave!.length; i++) rms += wave![i] * wave![i]
  audio.level = Math.min(1, (Math.sqrt(rms / wave!.length) / top) * 3.2)
  audio.bass = (audio.bands[0] + audio.bands[1] + audio.bands[2] + audio.bands[3]) / 4
  return audio
}

function fade(el: Player, to: number, done?: () => void) {
  const from = level(el)
  const start = performance.now()
  cancelAnimationFrame(el._fade!)
  const step = (now: number) => {
    const k = Math.min(1, (now - start) / FADE_MS)
    setLevel(el, from + (to - from) * k)
    if (k < 1) el._fade = requestAnimationFrame(step)
    else done?.()
  }
  el._fade = requestAnimationFrame(step)
}

function stopEl(el: Player) {
  fade(el, 0, () => {
    el.pause()
    el.removeAttribute('src')
    el.load()
  })
}

let hushed = false // a project video is playing with its own sound
/** Silence the music while something else is heard; the visitor's own mute setting is left alone. */
export function hushMusic(on: boolean) {
  if (hushed === on) return
  hushed = on
  sync()
}

/** The track that should be heard right now (null = silence). */
const wanted = () => (intro.running || hushed || !music.enabled || music.muted ? null : prefs.look)

function sync() {
  const id = wanted()
  if (id === null) {
    if (current) {
      const el = current.el
      fade(el, 0, () => el.pause())
    }
    music.playing = false
    if (current && current.id !== prefs.look) {
      stopEl(current.el)
      current = null
    }
    return
  }
  music.title = trackFor(id).title || ''
  if (!current || current.id !== id) {
    if (current) stopEl(current.el)
    const el = new Audio(trackFor(id).src)
    el.loop = true
    el.preload = 'auto'
    el.volume = 0
    current = { el, id }
  }
  if (!unlocked || document.hidden) return
  const el = current.el
  // routed through Web Audio only once the visitor has interacted (a context made earlier starts suspended,
  // and a suspended context would silence the track)
  analyse(el)
  if (actx?.state === 'suspended') actx.resume().catch(() => {})
  el.play()
    .then(() => {
      // muted / theme changed while play() was pending: don't resurrect this track
      if (wanted() !== id || current?.el !== el) {
        el.pause()
        return
      }
      music.playing = true
      fade(el, outVolume())
    })
    .catch(() => {
      music.playing = false
    })
}

export function setMuted(on: boolean) {
  music.muted = !!on
  write('music', on ? 'off' : 'on')
  unlocked = true // clicking the button counts as the interaction
  sync()
}
export const toggleMuted = () => setMuted(!music.muted)

export function setEnabled(on: boolean) {
  music.enabled = !!on
  write('musicEnabled', on ? 'on' : 'off')
  // switching music back on also un-mutes, so it's actually heard
  if (on && music.muted) {
    setMuted(false)
    return
  }
  unlocked = true
  sync()
}

/** Live volume from the slider (0..1). Dragging it up from muted un-mutes. */
export function setVolume(v: number) {
  music.volume = Math.max(0, Math.min(1, v))
  write('musicVolume', String(music.volume))
  if (music.volume > 0 && music.muted) {
    setMuted(false)
    return
  }
  if (current && music.playing) {
    cancelAnimationFrame(current.el._fade!)
    setLevel(current.el, outVolume())
  }
}

// first interaction unlocks audio
const unlock = () => {
  if (unlocked) return
  unlocked = true
  sync()
  for (const ev of EVENTS) window.removeEventListener(ev, unlock, true)
}
const EVENTS = ['pointerdown', 'keydown', 'touchstart']
for (const ev of EVENTS) window.addEventListener(ev, unlock, true)

// background tab: pause, resume on return
document.addEventListener('visibilitychange', () => {
  if (!current) return
  if (document.hidden) {
    current.el.pause()
    music.playing = false
  } else sync()
})

watch(() => [prefs.look, intro.running], sync, { immediate: true })
