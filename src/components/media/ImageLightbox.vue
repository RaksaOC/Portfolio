<template>
    <!--
        Full-screen image viewer for project screenshots.
        - opens with a "genie" effect: the image pours out of the thumbnail that was clicked (and back into it)
        - blurred page behind; glass ‹ › buttons at the sides, a gallery strip of the other shots below
        - the project's details sit to the right of every shot (under it on phones), laid out as plain text:
          overview, organisation, role, platform, users, highlights, stack, links, plus the shot's own
          caption when it has one (projects.details.<key>.shots). They pour out of / back into the
          thumbnail with the same genie as the image
        - close: only the × (top right) or Esc (a click beside the shot does nothing); ← / → and swipes navigate
        - a double tap on ‹ › (or ← / → twice) goes to the previous / next project (a project with one shot: a single
          tap). Its title comes up big in the middle in the theme's style, then the device and the details come back
        - opens at once with the details; a loader in the theme's style holds the frame until the 3D is drawn
    -->
    <div v-if="mounted" class="lb" :class="{ shown }" role="dialog" aria-modal="true"
        :aria-label="lightbox.title || 'Gallery'" data-lenis-prevent>
        <!-- the blurred page is a layer of its own, so the glass buttons and tags above it can bend it -->
        <i class="lb-back" aria-hidden="true"></i>
        <p class="lb-count" aria-live="polite">
            <span v-if="lightbox.title" class="lb-title">{{ lightbox.title }}</span>
            {{ lightbox.index + 1 }} / {{ lightbox.images.length }}
        </p>

        <button ref="closeRef" type="button" class="lb-btn lb-close" :aria-label="$t('settings.close')" @click="close">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"
                aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
            </svg>
        </button>

        <!-- between projects: the next one's title, big, with the theme's motif and its trail -->
        <Transition name="lb-intro">
            <div v-if="intro" :key="intro.title" class="lb-intro" :data-style="barStyle" :data-look="lookId" aria-hidden="true">
                <div class="lb-load lb-intro-mark" :data-style="barStyle" :data-look="lookId"
                    :style="{ '--knob': knob ? `url(${knob})` : 'none' }"><s v-for="(p, n) in TRAIL" :key="n" :style="p"></s><b></b></div>
                <p class="lb-intro-num">{{ intro.num }}</p>
                <h2 class="lb-intro-title"><span v-for="(w, wi) in intro.words" :key="wi" class="lb-intro-word"><span
                    v-for="(ch, ci) in w.chars" :key="ci" :style="{ '--i': w.at + ci }">{{ ch }}</span></span></h2>
                <i class="lb-intro-line"></i>
            </div>
        </Transition>

        <div class="lb-stage" :class="[{ 'has-panel': !!project }, phase && `is-${phase}`]">
            <div ref="mediaRef" class="lb-media" @pointerdown="onSwipeStart" @pointerup="onSwipeEnd">
                <!-- store art as it is; every other shot (covers too) on a 3D MacBook (in a window on its desktop) or,
                     when it is tall, an iPhone. Videos play on the screen. The source img/video is hidden: the canvas draws it -->
                <div ref="imgRef" class="lb-frame" :class="`f-${frame}`">
                    <img v-if="frame === 'none'" :key="current" class="lb-img" :src="current" :alt="imgAlt" draggable="false" @load="onMedia">
                    <div v-show="frame !== 'none'" class="lb-dev" :class="{ video: isVideo(current), loading }" @click="onDevClick">
                        <canvas ref="devRef" role="img" :aria-label="imgAlt"></canvas>
                        <!-- until the 3D is drawn: the theme's motif with a trail of its own stuff around it (petals falling
                             for Japan, embers rising for Volcano, electrons for Atomic...); shows only if it takes a moment -->
                        <div v-if="loading" class="lb-load" :data-style="barStyle" :data-look="lookId" role="status" aria-label="Loading"
                            :style="{ '--knob': knob ? `url(${knob})` : 'none' }"><s v-for="(p, n) in TRAIL" :key="n" :style="p"></s><b></b></div>
                        <template v-if="frame !== 'none'">
                            <video v-if="isVideo(current)" ref="srcRef" :key="current" class="lb-src" :src="current" :autoplay="!reduce"
                                muted loop playsinline preload="auto" @loadeddata="onMedia" @play="playing = true"
                                @pause="playing = false" @timeupdate="onTime"></video>
                            <img v-else ref="srcRef" :key="current" class="lb-src" :src="current" alt="" @load="onMedia">
                        </template>
                    </div>
                    <!-- the video bar, in the theme's material (data-style) with its motif riding along as the knob -->
                    <div v-if="frame !== 'none' && isVideo(current)" class="lb-vbar" :data-style="barStyle"
                        :style="{ '--p': progress, '--knob': `url(${knob})` }">
                        <button type="button" :aria-label="playing ? 'Pause' : 'Play'" @click="togglePlay">
                            <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="playing ? 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z' : 'M8 5.5v13l11-6.5z'" /></svg>
                        </button>
                        <div class="lb-seek" role="slider" tabindex="0" aria-label="Seek" aria-valuemin="0" aria-valuemax="100"
                            :aria-valuenow="Math.round(progress * 100)" @pointerdown="seekStart" @pointermove="seekMove"
                            @pointerup="seekEnd" @pointercancel="seekEnd" @keydown.left.stop.prevent="nudge(-0.05)"
                            @keydown.right.stop.prevent="nudge(0.05)">
                            <i class="lb-track"></i><i class="lb-fill"></i><b class="lb-knob"></b>
                        </div>
                    </div>
                </div>
            </div>

            <aside v-if="project" ref="panelRef" class="lb-panel" data-lenis-prevent>
                <header class="lb-head">
                    <h2 class="lb-name">{{ project.title }}</h2>
                    <span v-if="project.year" class="lb-chip">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICONS.year" /></svg>
                        {{ project.year }}
                    </span>
                </header>
                <p v-if="caption" :key="lightbox.index" class="lb-caption">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICONS.image" /></svg>
                    {{ caption }}
                </p>
                <p v-if="detail('summary')" class="lb-summary">{{ detail('summary') }}</p>

                <dl v-if="fields.length" class="lb-fields">
                    <div v-for="f in fields" :key="f.key" class="lb-field">
                        <!-- a round drop of glass, as tall as the label and the value beside it -->
                        <span class="lb-ico" aria-hidden="true"><svg viewBox="0 0 24 24"><path :d="ICONS[f.key]" /></svg></span>
                        <dt>{{ $t(`projects.fields.${f.key}`) }}</dt>
                        <dd :class="{ 'has-logo': f.logo }"><img v-if="f.logo" :src="f.logo" alt="">{{ f.value }}</dd>
                    </div>
                </dl>

                <section v-if="highlights.length" class="lb-section">
                    <h3>
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICONS.highlights" /></svg>
                        {{ $t('projects.fields.highlights') }}
                    </h3>
                    <ul class="lb-list">
                        <li v-for="h in highlights" :key="h">
                            <span class="lb-tick" aria-hidden="true"><svg viewBox="0 0 24 24"><path :d="ICONS.check" /></svg></span>
                            {{ h }}
                        </li>
                    </ul>
                </section>

                <section v-if="project.techStack?.length" class="lb-section">
                    <h3>
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICONS.stack" /></svg>
                        {{ $t('projects.fields.stack') }}
                    </h3>
                    <div class="lb-stack">
                        <span v-for="tech in project.techStack" :key="tech" class="lb-tag">{{ tech }}</span>
                    </div>
                </section>

                <div v-if="project.githubLink || project.ytLink" class="lb-links">
                    <a v-if="project.githubLink" :href="project.githubLink" target="_blank" rel="noopener">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICONS.code" /></svg>
                        {{ $t('projects.github') }}
                    </a>
                    <a v-if="project.ytLink" :href="project.ytLink" target="_blank" rel="noopener">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICONS.link" /></svg>
                        {{ $t('projects.demo') }}
                    </a>
                </div>
            </aside>
        </div>

        <template v-if="lightbox.images.length > 1 || project">
            <button type="button" class="lb-btn lb-prev" :aria-label="lightbox.images.length > 1 ? 'Previous image (double tap: previous project)' : 'Previous project'" @click="arrow(-1, $event)">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"
                    stroke-linejoin="round" aria-hidden="true">
                    <path d="M15 6l-6 6 6 6" />
                </svg>
            </button>
            <button type="button" class="lb-btn lb-next" :aria-label="lightbox.images.length > 1 ? 'Next image (double tap: next project)' : 'Next project'" @click="arrow(1, $event)">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"
                    stroke-linejoin="round" aria-hidden="true">
                    <path d="M9 6l6 6-6 6" />
                </svg>
            </button>

            <div v-if="lightbox.images.length > 1" ref="stripRef" class="lb-strip">
                <button v-for="(src, i) in lightbox.images" :key="src + i" type="button" class="lb-thumb"
                    :class="{ active: i === lightbox.index, video: isVideo(src) }"
                    :aria-label="`${isVideo(src) ? 'Video' : 'Image'} ${i + 1}`"
                    :aria-current="i === lightbox.index" @click="go(i - lightbox.index)">
                    <img :src="isVideo(src) ? posterOf(src) : src" alt="" loading="lazy" draggable="false">
                    <svg v-if="isVideo(src)" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" /></svg>
                </button>
            </div>
        </template>
    </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { lightbox, isVideo, posterOf, projectSlides } from '../../core/lightbox';
import { BUILT_AT, projects, descKeys } from '../../data/projects';
import { lenis } from '../../core/lenis';
import { freezeFrames } from '../../core/ticker';
import { createDeviceStage, frameAspect } from './deviceStage';
import { motifIcon } from './deviceStickers';
import { styleOf } from '../common/sectionFlavors';

const mounted = ref(false); // in the DOM (stays during the closing animation)
const shown = ref(false); // backdrop / chrome visible
const imgRef = ref(null); // the framed shot: what the genie carries
const mediaRef = ref(null);
const stripRef = ref(null);
const closeRef = ref(null);
const panelRef = ref(null);
let busy = false;
const { t, te } = useI18n();

/* ---------- Details panel ---------- */
// 24px stroke icons (one path each)
const ICONS = {
    org: 'M3 21h18M5 21V9l7-5 7 5v12M9.5 21v-5h5v5M9 12h.01M15 12h.01',
    builtAt: 'M4 21V7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v14M4 21h16M9 9h2M13 9h2M9 13h2M13 13h2M10 21v-3h4v3',
    role: 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 21a7.5 7.5 0 0 1 15 0',
    platform: 'M3 5h12v9H3zM6.5 18h5M9 14v4M17 8h4v12h-4zM19 17h.01',
    users: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.3a3.5 3.5 0 0 1 0 6.4M17.5 14.2a6.5 6.5 0 0 1 4 5.8',
    year: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5',
    highlights: 'M12 3l2.2 5.6L20 11l-5.8 2.4L12 19l-2.2-5.6L4 11l5.8-2.4z',
    check: 'M5 12.5l4.2 4.2L19 7',
    stack: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5',
    code: 'M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16',
    link: 'M14 4h6v6M20 4l-9 9M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5',
    image: 'M4 5h16v14H4zM4 16l5-5 4 4 2.5-2.5L20 17M15.5 9.5h.01',
};
const FIELDS = ['org', 'builtAt', 'role', 'platform', 'users'];

const project = computed(() => lightbox.project);
const current = computed(() => lightbox.images[lightbox.index]);
const base = computed(() => (project.value?.key ? `projects.details.${project.value.key}` : null));
const detail = (k) => (base.value && te(`${base.value}.${k}`) ? t(`${base.value}.${k}`) : '');
const builtAt = computed(() => project.value?.builtAt);
const fields = computed(() => FIELDS.map((key) => (key === 'builtAt'
    ? { key, value: builtAt.value && t(`projects.builtAt.${builtAt.value}`), logo: BUILT_AT[builtAt.value] }
    : { key, value: detail(key) })).filter((f) => f.value));
const highlights = computed(() => {
    const out = [];
    for (let i = 0; base.value && te(`${base.value}.highlights.${i}`); i++) out.push(t(`${base.value}.highlights.${i}`));
    return out;
});
const caption = computed(() => {
    const src = current.value || '';
    const file = src.split('/').pop();
    // keys with a dot need the list form in vue-i18n paths
    const key = base.value && `${base.value}.shots['${file}']`;
    return key && te(key) ? t(key) : '';
});
/* ---------- Frames ---------- */
// the shot's own size, once it has loaded
const nat = ref({ w: 16, h: 9, src: '' });
function onMedia(e) {
    const el = e.target, w = el.naturalWidth || el.videoWidth, h = el.naturalHeight || el.videoHeight;
    if (w && h) nat.value = { w, h, src: current.value };
}
// every shot of the project is measured as soon as the viewer opens (and so is already loaded when it's shown):
// the device for the next one is known before it's on screen
const dims = reactive({});
function measureAll() {
    for (const src of lightbox.images) {
        if (!src || dims[src]) continue;
        if (isVideo(src)) {
            const v = document.createElement('video');
            v.preload = 'metadata';
            v.muted = true;
            v.onloadedmetadata = () => { if (v.videoWidth) dims[src] = { w: v.videoWidth, h: v.videoHeight }; v.removeAttribute('src'); v.load(); };
            v.src = src;
        } else {
            const im = new Image();
            im.decoding = 'async';
            im.onload = () => { if (im.naturalWidth) dims[src] = { w: im.naturalWidth, h: im.naturalHeight }; };
            im.src = src;
        }
    }
}
let lastDevice = 'mac'; // until a shot is measured it stays on the device already showing (no jump to the Mac and back)
const frame = computed(() => {
    const src = current.value, p = project.value;
    if (!p && !isVideo(src)) return 'none';
    // store art and phone mockups (projects marked frame: 'none') in a 3D frame of the theme's stuff; the rest, covers too, on a device
    if (!isVideo(src) && p.frame === 'none' && src !== (p.mainImage || p.image?.[0])) return 'art';
    const d = nat.value.src === src ? nat.value : dims[src];
    if (!d) return lastDevice;
    return d.h > d.w * 1.5 ? 'phone' : 'mac';
});
watch(frame, (f) => { if (f === 'mac' || f === 'phone') lastDevice = f; });

const devRef = ref(null);
const srcRef = ref(null);
let stage = null;
function fit() {
    const box = mediaRef.value;
    if (!box) return;
    if (frame.value === 'none') {
        const el = imgRef.value?.querySelector('.lb-img');
        if (!el) return;
        const { w, h } = nat.value;
        const sc = Math.min(box.clientWidth / w, box.clientHeight / h, 1);
        el.style.width = `${Math.max(40, w * sc).toFixed(1)}px`;
        el.style.height = `${Math.max(40, h * sc).toFixed(1)}px`;
        return;
    }
    const dev = devRef.value?.parentElement;
    if (!dev) return;
    const A = frameAspect(frame.value, nat.value.w / nat.value.h), bar = isVideo(current.value) ? 52 : 0;
    const w = Math.min(box.clientWidth, (box.clientHeight - bar) * A), h = w / A;
    dev.style.width = `${w.toFixed(1)}px`;
    dev.style.height = `${h.toFixed(1)}px`;
    stage?.resize(w, h);
}
const loading = ref(false);
let showSeq = 0;
// let the browser paint what it has (the viewer, the loader) before the heavy work
const painted = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
async function showDevice() {
    fit();
    if (frame.value === 'none' || !devRef.value || !srcRef.value || nat.value.src !== current.value) return;
    const seq = ++showSeq;
    if (!stage) {
        await painted();
        if (seq !== showSeq || !mounted.value || !devRef.value) return;
        stage ??= createDeviceStage(devRef.value);
        fit();
    }
    await stage.show(frame.value, srcRef.value, lightbox.title, barStyle.value);
    if (seq === showSeq) loading.value = false;
}
watch([frame, nat], () => nextTick(showDevice));
const onResize = () => fit();

// video controls (the canvas shows it; the hidden video plays it)
const playing = ref(false);
const progress = ref(0);
const onTime = (e) => { progress.value = e.target.duration ? e.target.currentTime / e.target.duration : 0; };
const togglePlay = () => { const v = srcRef.value; if (v instanceof HTMLVideoElement) (v.paused ? v.play() : v.pause())?.catch?.(() => { }); };
const seekTo = (f) => { const v = srcRef.value; if (v?.duration) { v.currentTime = Math.max(0, Math.min(1, f)) * v.duration; progress.value = v.currentTime / v.duration; } };
let seeking = false;
const seekAt = (e) => { const r = e.currentTarget.getBoundingClientRect(); seekTo((e.clientX - r.left) / r.width); };
const seekStart = (e) => { seeking = true; e.currentTarget.setPointerCapture?.(e.pointerId); seekAt(e); };
const seekMove = (e) => { if (seeking) seekAt(e); };
const seekEnd = () => { seeking = false; };
const nudge = (d) => seekTo(progress.value + d);
// the theme's look for the bar, taken when the viewer opens
const knob = ref('');
const barStyle = ref('glass');
const lookId = ref('monochrome');
// the loader's twelve bits: a place on the ring (--i), and for the ones that rise or fall a lane (--x) and a size (--r)
const LANES = [-22, 14, -6, 26, -16, 4, 20, -26, 10, -12, 24, -2], SIZES = [3, 1, 5, 0, 2, 4, 1, 3, 0, 5, 2, 4];
const TRAIL = LANES.map((x, i) => ({ '--i': i, '--x': `${x}px`, '--r': SIZES[i] }));
const themeBar = () => {
    const look = document.documentElement.dataset.look;
    lookId.value = look || 'monochrome';
    barStyle.value = look === 'deep-ocean' ? 'wave' : styleOf(look);
    try { knob.value = motifIcon(64); } catch { knob.value = ''; }
};
let swipedAt = 0;
const onDevClick = () => { if (!stage?.dragged && performance.now() - swipedAt > 300) togglePlay(); }; // dragging turns the device round

const imgAlt = computed(() => caption.value || (lightbox.title ? `${lightbox.title} ${lightbox.index + 1}` : ''));

const reduce = (() => {
    try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
})();

/* ---------- Genie ----------
   The image is laid out at its final size; a transform carries it from the thumbnail to there, while a
   clip-path funnel (narrow at the edge nearest the thumbnail, opening up away from it) makes it look
   like it pours out. Same number of polygon points in every frame so the browser can interpolate. */
const N = 10;
function funnel(pinch, edge) {
    // pinch 0..1: how much the edge facing the thumbnail is squeezed (0 = plain rectangle)
    const left = [];
    const right = [];
    for (let i = 0; i <= N; i++) {
        const f = i / N; // 0 at the far edge, 1 at the thumbnail edge
        const inset = (pinch * 46 * f * f * (3 - 2 * f)).toFixed(2); // smoothstep curve
        const pos = (edge === 'top' ? (1 - f) : f) * 100;
        left.push(`${inset}% ${pos}%`);
        right.push(`${(100 - inset).toFixed(2)}% ${pos}%`);
    }
    return `polygon(${[...left, ...right.reverse()].join(', ')})`;
}

function genieFrames(from, to) {
    // origin below the image -> squeeze the bottom edge, otherwise the top
    const edge = from.top + from.height / 2 > to.top + to.height / 2 ? 'bottom' : 'top';
    const at = (k, sx, sy) => {
        const x = from.left - to.left;
        const y = from.top + (edge === 'bottom' ? from.height : 0) - (to.top + (edge === 'bottom' ? to.height : 0));
        return `translate(${x * k}px, ${y * k}px) scale(${sx}, ${sy})`;
    };
    const sx0 = Math.max(0.02, from.width / to.width);
    const sy0 = Math.max(0.02, from.height / to.height);
    const lerp = (a, b, k) => a + (b - a) * k;
    return {
        edge,
        frames: [
            { transform: at(1, sx0, sy0), clipPath: funnel(0, edge), opacity: 0, offset: 0 },
            // stretches along the pour first while still narrow where it leaves the thumbnail
            { transform: at(0.55, lerp(sx0, 1, 0.45), lerp(sy0, 1, 0.8)), clipPath: funnel(0.9, edge), opacity: 0.3, offset: 0.4 },
            { transform: at(0.15, lerp(sx0, 1, 0.88), 1.02), clipPath: funnel(0.35, edge), opacity: 0.6, offset: 0.72 },
            { transform: 'translate(0px, 0px) scale(1, 1)', clipPath: funnel(0, edge), opacity: 1, offset: 1 },
        ],
    };
}


const EASE_OUT = 'cubic-bezier(0.3, 0.7, 0.2, 1)';
const EASE_IN = 'cubic-bezier(0.6, 0, 0.8, 0.4)';

// pour `el` out of the thumbnail
function pourOut(el, from, delay = 0) {
    const { frames, edge } = genieFrames(from, el.getBoundingClientRect());
    el.style.transformOrigin = edge === 'bottom' ? '0 100%' : '0 0';
    return el.animate(frames, { duration: 620, delay, easing: EASE_OUT, fill: 'backwards' }).finished.catch(() => { });
}

// ...and back into it: the opening frames played backwards
function pourIn(el, from, delay = 0) {
    const { frames, edge } = genieFrames(from, el.getBoundingClientRect());
    el.style.transformOrigin = edge === 'bottom' ? '0 100%' : '0 0';
    const back = frames.slice().reverse().map((f) => ({ ...f, offset: 1 - f.offset }));
    return el.animate(back, { duration: 480, delay, easing: EASE_IN, fill: 'both' }).finished.catch(() => { });
}

async function openFx() {
    themeBar();
    lastDevice = 'mac';
    measureAll();
    freezeFrames(true, 'viewer'); // the page behind is blurred and still: its 3D needn't draw while the device does
    mounted.value = true;
    lenis.stop();
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    loading.value = true;
    await nextTick();
    // no waiting for the shot or the 3D: the frame pours out with the details at once, the loader in it
    fit();
    showDevice();
    const img = imgRef.value;
    const panelEl = panelRef.value;
    requestAnimationFrame(() => { shown.value = true; });
    scrollThumb();
    closeRef.value?.focus({ preventScroll: true });
    const from = lightbox.origin;
    if (!from || reduce || !img) return;
    busy = true;
    // the details follow the image out a beat later
    await Promise.all([pourOut(img, from), panelEl && pourOut(panelEl, from, 90)]);
    busy = false;
}

async function close() {
    if (busy || !mounted.value) return;
    const img = imgRef.value;
    const panelEl = panelRef.value;
    const from = lightbox.origin;
    shown.value = false;
    freezeFrames(false, 'viewer');
    if (img && from && !reduce) {
        busy = true;
        // the details go first, the image follows them in
        await Promise.all([panelEl && pourIn(panelEl, from), pourIn(img, from, panelEl ? 70 : 0)]);
        busy = false;
    } else {
        await new Promise((r) => setTimeout(r, 250));
    }
    mounted.value = false;
    intro.value = null;
    phase.value = '';
    showSeq++;
    stage?.dispose();
    stage = null;
    loading.value = false;
    lightbox.open = false;
    lenis.start();
    window.removeEventListener('keydown', onKey);
    window.removeEventListener('resize', onResize);
}

/* ---------- Navigation ---------- */
async function go(step) {
    const n = lightbox.images.length;
    if (!step || n < 2 || busy) return;
    const before = frame.value;
    lightbox.index = (lightbox.index + step + n) % n;
    scrollThumb();
    await nextTick();
    // the same Mac or iPhone: it stays put and only its screen changes (deviceStage swap); another device comes in
    const same = !!stage && frame.value === before && (before === 'mac' || before === 'phone');
    if (!same) loading.value = true;
    fit();
    if (reduce || same) return;
    const dir = step > 0 ? 1 : -1;
    imgRef.value?.animate(
        [{ opacity: 0, transform: `translateX(${dir * 60}px) scale(0.97)` }, { opacity: 1, transform: 'none' }],
        { duration: 380, easing: 'cubic-bezier(0.34, 1.3, 0.5, 1)' },
    );
}

/* ---------- Next / previous project ---------- */
// ‹ › tapped twice quickly (or ← / → pressed twice): the next project; once: the next shot
const DOUBLE_MS = 380;
let lastTap = { dir: 0, t: 0 };
// timed by when the tap happened (e.timeStamp), not when it is handled: the first one's shot change can keep the page busy
function arrow(dir, e) {
    const now = e?.timeStamp || performance.now();
    const twice = lastTap.dir === dir && now - lastTap.t < DOUBLE_MS;
    lastTap = twice ? { dir: 0, t: 0 } : { dir, t: now };
    if (project.value && (twice || lightbox.images.length < 2)) goProject(dir);
    else go(dir);
}

const intro = ref(null); // { title, num, words } while the title card is up
const phase = ref(''); // 'out': the old project leaves; 'in': the new one comes back, its details a beat after
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// the projects in the order the page shows them (the whole list when the page shows fewer than two)
function projectList() {
    const titles = [...new Set([...document.querySelectorAll('.project-card[aria-label]')].map((el) => el.getAttribute('aria-label')))];
    const shown = titles.map((tt) => projects.find((p) => p.title === tt)).filter(Boolean);
    // with its text keys, as the Projects section hands a project over (sections/Projects.vue)
    return (shown.length > 1 ? shown : projects).map((p) => ({ ...p, key: descKeys[p.number], description: t(`projects.items.${descKeys[p.number]}`) }));
}
function cardOf(title) {
    const el = [...document.querySelectorAll('.project-card[aria-label]')].find((c) => c.getAttribute('aria-label') === title);
    const r = el?.getBoundingClientRect();
    return r && r.bottom > 0 && r.top < innerHeight && r.width ? r : null; // pours back into its card only if that is on screen
}
async function goProject(dir) {
    if (busy || !project.value) return;
    const list = projectList();
    const at = list.findIndex((p) => p.title === project.value.title);
    const next = list[((at < 0 ? (dir > 0 ? -1 : 0) : at) + dir + list.length) % list.length];
    if (!next || next.title === project.value.title) return;
    busy = true;
    const n = list.indexOf(next) + 1, pad = (x) => String(x).padStart(2, '0');
    let k = 0;
    const words = next.title.split(/\s+/).map((w) => { const word = { chars: [...w], at: k }; k += w.length; return word; });
    intro.value = { title: next.title, num: `${pad(n)} / ${pad(list.length)}`, words };
    phase.value = 'out';
    await wait(reduce ? 150 : 420); // the old project fades under the title
    lightbox.images = projectSlides(next);
    lightbox.index = 0;
    lightbox.title = next.title;
    lightbox.project = next;
    lightbox.origin = cardOf(next.title);
    loading.value = true; // the canvas stays hidden until the new shot is on the device
    measureAll();
    await nextTick();
    if (panelRef.value) panelRef.value.scrollTop = 0;
    scrollThumb();
    fit();
    await wait(reduce ? 450 : 1150); // the title holds
    intro.value = null;
    phase.value = 'in';
    busy = false;
    await wait(1100);
    if (phase.value === 'in') phase.value = '';
}

function scrollThumb() {
    nextTick(() => {
        const strip = stripRef.value;
        const active = strip?.querySelector('.lb-thumb.active');
        if (!strip || !active) return;
        strip.scrollTo({ left: active.offsetLeft - strip.clientWidth / 2 + active.clientWidth / 2, behavior: 'smooth' });
    });
}

const onKey = (e) => {
    if (e.key === 'Escape') close();
    else if (e.target instanceof HTMLVideoElement || e.target instanceof HTMLInputElement) return; // the arrows seek in a focused video
    else if (e.key === 'ArrowRight') arrow(1, e);
    else if (e.key === 'ArrowLeft') arrow(-1, e);
};

let swipeX = null;
const onSwipeStart = (e) => { swipeX = e.target instanceof HTMLVideoElement || e.target.closest?.('.lb-dev, .lb-vbar') ? null : e.clientX; }; // not while scrubbing
const onSwipeEnd = (e) => {
    if (swipeX == null) return;
    const dx = e.clientX - swipeX;
    swipeX = null;
    if (Math.abs(dx) > 8) swipedAt = performance.now();
    if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
};

watch(() => lightbox.open, (open) => { if (open && !mounted.value) openFx(); else if (!open && mounted.value) close(); }); // closed from outside too (the AI chat)
onBeforeUnmount(() => { freezeFrames(false, 'viewer'); stage?.dispose(); window.removeEventListener('keydown', onKey); window.removeEventListener('resize', onResize); });
</script>

<style scoped>
.lb {
    position: fixed;
    inset: 0;
    z-index: 10001;
    display: grid;
    /* minmax(0, 1fr): the stage row never grows past the viewport, however tall the image is */
    grid-template-rows: auto minmax(0, 1fr) auto;
    padding: 20px 20px 18px;
    color: var(--light);
    font-family: var(--poppins);
}

/* blurred page behind */
.lb-back {
    position: fixed;
    inset: 0;
    z-index: -1;
    pointer-events: none;
    background: color-mix(in srgb, var(--dark) 0%, transparent);
    -webkit-backdrop-filter: blur(0px);
    backdrop-filter: blur(0px);
    transition: background 0.35s ease, backdrop-filter 0.35s ease, -webkit-backdrop-filter 0.35s ease !important;
}

.lb.shown .lb-back {
    background: color-mix(in srgb, var(--dark) 55%, transparent);
    -webkit-backdrop-filter: blur(13px) saturate(1.25);
    backdrop-filter: blur(13px) saturate(1.25);
}

/* chrome fades in after the image starts pouring */
.lb-count,
.lb-btn,
.lb-strip {
    opacity: 0;
    transition: opacity 0.25s ease, translate 0.45s cubic-bezier(0.34, 1.5, 0.5, 1) !important;
}

.lb.shown :is(.lb-count, .lb-btn, .lb-strip) {
    opacity: 1;
    transition-delay: 0.2s !important;
}

.lb-count {
    margin: 0;
    justify-self: start;
    align-self: center;
    font-size: var(--XS);
    color: var(--gray-light);
    font-variant-numeric: tabular-nums;
    padding-right: 64px;
}

.lb-title {
    color: var(--light);
    font-weight: 600;
    margin-right: 10px;
}

.lb-stage {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 28px;
    min-height: 0;
    padding: 10px 80px;
}

/* the image's box fills whatever the details panel (pinned far right) leaves; the image is centred in it,
   whether the shot is tall or wide */
.lb-media {
    flex: 1 1 0;
    min-width: 0;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    touch-action: pan-y;
}

/* ---------- Details / caption panel ---------- */
.lb-panel {
    flex: 0 0 360px;
    max-height: 100%;
    overflow-y: auto;
    overscroll-behavior: contain;
    display: flex;
    flex-direction: column;
    gap: 20px;
    padding: 4px 6px 4px 0;
    text-align: left;
    color: var(--light);
    scrollbar-width: thin;
}

/* sections keep their size; the panel scrolls instead */
.lb-panel > * {
    flex-shrink: 0;
}

/* a thin divider above each section after the intro (name, caption, overview) */
.lb-panel > :is(.lb-fields, .lb-section, .lb-links) {
    padding-top: 18px;
    border-top: 1px solid color-mix(in srgb, var(--light) 14%, transparent);
}


.lb-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
}

.lb-name {
    margin: 0;
    font-family: var(--look-display, var(--poppins));
    font-size: var(--M);
    line-height: 1.25;
    color: var(--light);
}

.lb-chip {
    flex: none;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 4px 10px;
    border-radius: 20px;
    font-size: var(--XS);
    color: var(--accent, var(--light));
    border: 1px solid color-mix(in srgb, var(--accent, white) 45%, transparent);
    background: color-mix(in srgb, var(--accent, white) 10%, transparent);
}

.lb-panel svg {
    flex: none;
    width: 16px;
    height: 16px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.9;
    stroke-linecap: round;
    stroke-linejoin: round;
}

.lb-summary {
    margin: 0;
    font-size: var(--S);
    line-height: 1.6;
    color: color-mix(in srgb, var(--light) 88%, transparent);
}

.lb-caption {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    margin: -6px 0 0;
    font-size: var(--XS);
    line-height: 1.55;
    color: var(--accent, var(--light));
    animation: lb-fade 0.35s ease both;
}

.lb-caption svg {
    margin-top: 2px;
}

@keyframes lb-fade {
    from {
        opacity: 0;
        translate: 0 6px;
    }
}

.lb-fields {
    display: grid;
    gap: 14px;
    margin: 0;
}

.lb-field {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    column-gap: 12px;
    row-gap: 2px;
    align-items: center;
}

/* round glass drops (the glass itself: small glass in themes/shared/base.css; this is the look without it) */
.lb-ico,
.lb-tick {
    flex: none;
    display: grid;
    place-items: center;
    box-sizing: border-box;
    border-radius: 50%;
    color: var(--accent, var(--light));
    border: 1px solid color-mix(in srgb, var(--light) 22%, transparent);
    background: linear-gradient(150deg, color-mix(in srgb, white 13%, transparent), transparent 45%),
        color-mix(in srgb, var(--light) 6%, transparent);
    box-shadow: inset 0 1px 0 color-mix(in srgb, white 30%, transparent);
}

/* as tall as the two lines beside it (label + value) */
.lb-ico {
    grid-row: span 2;
    align-self: start;
    width: 2.6rem;
    height: 2.6rem;
}

.lb-ico svg {
    width: 18px !important;
    height: 18px !important;
}

.lb-tick {
    width: 1.35rem;
    height: 1.35rem;
    margin-top: 0.05rem;
}

.lb-tick svg {
    width: 11px !important;
    height: 11px !important;
    stroke-width: 3 !important;
}

.lb-field dt {
    align-self: end;
    font-size: var(--XXS);
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--gray-light);
}

.lb-field dd {
    align-self: start;
    margin: 0;
    font-size: var(--XS);
    line-height: 1.5;
}

.lb-field .has-logo {
    display: flex;
    align-items: center;
    gap: 8px;
}

.lb-field .has-logo img {
    flex: none;
    width: 22px;
    height: 22px;
    padding: 2px;
    box-sizing: border-box;
    object-fit: contain;
    border-radius: 5px;
    background: #fff;
}

.lb-section {
    display: grid;
    gap: 10px;
}

.lb-section h3 {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 0;
    font-size: var(--XS);
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--gray-light);
}

.lb-section h3 svg {
    color: var(--accent, var(--light));
}

.lb-list {
    display: grid;
    gap: 8px;
    margin: 0;
    padding: 0;
    list-style: none;
}

.lb-list li {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    font-size: var(--XS);
    line-height: 1.5;
}


.lb-stack {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
}

.lb-stack span {
    padding: 4px 10px;
    border-radius: 20px;
    font-size: var(--XXS);
    border: 1px solid color-mix(in srgb, var(--accent, white) 40%, transparent);
}

.lb-links {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin-top: 2px;
}

.lb-links a {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 9px 16px;
    border-radius: 30px;
    font-size: var(--XS);
    color: var(--light);
    text-decoration: none;
    cursor: var(--cursor-pointer, pointer);
    border: 1px solid color-mix(in srgb, white 22%, transparent);
    background: color-mix(in srgb, var(--light) 6%, transparent);
    transition: border-color 0.2s ease, color 0.2s ease, background-color 0.2s ease !important;
}

.lb-links a:hover {
    color: var(--accent, var(--light));
    border-color: color-mix(in srgb, var(--accent, white) 60%, transparent);
    background: color-mix(in srgb, var(--accent, white) 10%, transparent);
}

.lb-frame {
    display: flex;
    align-items: center;
    justify-content: center;
    max-width: 100%;
    max-height: 100%;
    will-change: transform, clip-path;
}

.lb-img {
    display: block;
    min-width: 0;
    min-height: 0;
    max-width: 100%;
    max-height: 100%;
    object-fit: contain;
    user-select: none;
}

.f-none .lb-img {
    border-radius: 14px;
    box-shadow: 0 30px 80px rgba(0, 0, 0, 0.45);
}

.lb-frame:not(.f-none) {
    flex-direction: column;
    gap: 4px;
}

.lb-dev {
    position: relative;
}

.lb-dev canvas {
    /* bigger than the box (OVERDRAW in deviceStage.js), centred on it, so a turned device is never cut off */
    position: absolute;
    left: -30%;
    top: -30%;
    width: 160%;
    height: 160%;
    pointer-events: none;
    transition: opacity 0.45s ease;
}

.lb-dev.loading canvas {
    opacity: 0;
    transition: none;
}

/* the loader: the theme's motif in the middle, a trail of the theme's own stuff around it; it fades in only if the
   wait is noticeable. By default twelve bits on a ring light up one after another (a comet going round); a theme
   gives them its shape (diamonds, hexagons, gear teeth, stars...) or its own motion (falling, rising, orbiting) */
.lb-load {
    --c: var(--accent, var(--light));
    position: absolute;
    left: 50%;
    top: 50%;
    width: 84px;
    height: 84px;
    margin: -42px 0 0 -42px;
    display: grid;
    place-items: center;
    pointer-events: none;
    animation: lb-load-in 0.35s 0.18s ease both;
}

.lb-load s {
    --s: 7px;
    position: absolute;
    left: 50%;
    top: 50%;
    width: var(--s);
    height: var(--s);
    margin: calc(var(--s) / -2);
    border-radius: 50%;
    background: var(--c);
    transform: rotate(calc(var(--i) * 30deg)) translateY(-36px) rotate(var(--tilt, 0deg));
    animation: lb-trail 1.2s linear infinite;
    animation-delay: calc(var(--i) * 0.1s - 1.2s);
}

.lb-load b {
    width: 34px;
    height: 34px;
    background: var(--knob) center / contain no-repeat;
    animation: lb-bob 1.2s ease-in-out infinite;
}

/* ---- shapes on the ring ---- */
.lb-load[data-look="interstellar"] s { --s: 4px; background: #fff; box-shadow: 0 0 6px #cfe3ff; }
.lb-load[data-look="angkor"] s { --s: 6px; --tilt: 45deg; border-radius: 1px; background: linear-gradient(135deg, #f1d58c, #a07a2c); }
.lb-load[data-look="greek"] s { width: 10px; height: 5px; margin: -2.5px -5px; --tilt: 90deg; border-radius: 0 100% 0 100%; background: #b9c27a; }
.lb-load[data-look="greek"] s:nth-child(even) { --tilt: 110deg; }
.lb-load[data-look="futuristic"] s { --s: 8px; border-radius: 0; clip-path: polygon(25% 5%, 75% 5%, 100% 50%, 75% 95%, 25% 95%, 0 50%); }
.lb-load:is([data-look="neon-poster"], [data-look="night-session"]) s {
    --s: 10px;
    border-radius: 0;
    clip-path: polygon(50% 0, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%);
}
.lb-load[data-look="neon-poster"] s { filter: drop-shadow(0 0 4px var(--c)); }
.lb-load[data-look="night-session"] s { --s: 8px; background: #fff3c4; animation-duration: 1.8s; animation-delay: calc(var(--i) * 0.15s - 1.8s); }
.lb-load[data-look="cyberpunk"] s {
    width: 13px;
    height: 3px;
    margin: -1.5px -6.5px;
    --tilt: 90deg;
    border-radius: 2px;
    box-shadow: 0 0 6px var(--c), 0 0 12px var(--c);
    animation-timing-function: steps(3);
}
.lb-load[data-look="cyberpunk"] s:nth-child(even) { --c: #ff2bd6; }
.lb-load:is([data-look="pop-block"], [data-look="retro"], [data-look="open-house"], [data-look="reading-room"]) s { border-radius: 1.5px; animation-timing-function: steps(4); }
.lb-load[data-look="reading-room"] s { width: 5px; height: 8px; margin: -4px -2.5px; animation-timing-function: linear; }
.lb-load[data-look="pop-block"] s { --s: 9px; border-radius: 2px; box-shadow: 2px 2px 0 #000; }
.lb-load[data-look="pop-block"] s:nth-child(3n + 1) { --c: #ffd23f; }
.lb-load[data-look="pop-block"] s:nth-child(3n + 2) { --c: #ff4f79; }
.lb-load[data-look="pop-block"] s:nth-child(3n) { --c: #3fa9f5; }
.lb-load[data-look="retro"] s:nth-child(3n + 1) { --c: #ffb347; }
.lb-load[data-look="retro"] s:nth-child(3n + 2) { --c: #ff5e7e; }
.lb-load[data-look="clay"] s { --s: 11px; animation: lb-squash-trail 1.2s cubic-bezier(0.6, -0.4, 0.4, 1.4) infinite; animation-delay: calc(var(--i) * 0.1s - 1.2s); }
.lb-load[data-look="desert"] s {
    --s: 3px;
    background: #e8c486;
    transform: rotate(calc(var(--i) * 30deg)) translateY(calc(-24px - var(--r) * 3px));
    animation-duration: 0.9s;
    animation-delay: calc(var(--i) * 0.075s - 0.9s);
}
/* gear teeth: a whole gear turning in ticks */
.lb-load:is([data-look="machined"], [data-look="brass-works"]) s {
    width: 7px;
    height: 11px;
    margin: -5.5px -3.5px;
    border-radius: 1.5px;
    background: linear-gradient(#eef1f4, #6d737c);
    animation: lb-gear 2.4s steps(12) infinite;
}
.lb-load[data-look="brass-works"] s { background: linear-gradient(#f1d58c, #8a6420); }

/* ---- falling: petals, leaves, snow, ones and zeros ---- */
.lb-load:is([data-look="japan"], [data-look="nature"], [data-look="frosted"], [data-look="neon-terminal"]) s {
    left: calc(50% + var(--x));
    top: 50%;
    transform: none;
    animation: lb-fall 2.6s linear infinite;
    animation-delay: calc(var(--i) * -0.22s);
}
.lb-load[data-look="japan"] s { width: 9px; height: 6px; margin: -3px -4.5px; border-radius: 100% 0 100% 0; background: #ffb7c5; }
.lb-load[data-look="nature"] s { width: 10px; height: 6px; margin: -3px -5px; border-radius: 0 100% 0 100%; background: #7cc464; }
.lb-load[data-look="nature"] s:nth-child(3n) { background: #d9b24a; }
.lb-load[data-look="frosted"] s {
    --s: calc(3px + var(--r) * 0.6px);
    background: #fff;
    box-shadow: 0 0 6px #bfe6ff;
    animation: lb-snow 3.4s linear infinite;
    animation-delay: calc(var(--i) * -0.29s);
}
.lb-load[data-look="neon-terminal"] s {
    width: auto;
    height: auto;
    margin: -7px -4px;
    border-radius: 0;
    background: none;
    color: var(--c);
    font: 700 12px/1 ui-monospace, Menlo, monospace;
    text-shadow: 0 0 6px var(--c);
    animation: lb-rain 1.6s steps(8) infinite;
    animation-delay: calc(var(--i) * -0.14s);
}
.lb-load[data-look="neon-terminal"] s::before { content: "1"; }
.lb-load[data-look="neon-terminal"] s:nth-child(3n)::before { content: "0"; }

/* ---- rising: bubbles, embers ---- */
.lb-load:is([data-look="deep-ocean"], [data-look="deep-lab"], [data-look="volcano"]) s {
    left: calc(50% + var(--x));
    top: 50%;
    transform: none;
    animation: lb-rise 2.2s ease-in infinite;
    animation-delay: calc(var(--i) * -0.18s);
}
.lb-load:is([data-look="deep-ocean"], [data-look="deep-lab"]) s {
    --s: calc(4px + var(--r) * 1.2px);
    background: color-mix(in srgb, var(--c) 18%, transparent);
    border: 1.5px solid var(--c);
}
.lb-load[data-look="volcano"] s {
    --s: calc(3px + var(--r) * 0.5px);
    background: radial-gradient(#ffe7a8, #ff6a1f 70%);
    box-shadow: 0 0 6px #ff6a1f, 0 0 12px #ff3d00;
    animation-duration: 1.8s;
}

/* ---- orbiting: three tilted orbits, an electron on each ---- */
.lb-load:is([data-look="atomic"], [data-look="orbit"]) s { display: none; }
.lb-load:is([data-look="atomic"], [data-look="orbit"]) s:nth-child(-n + 3) {
    display: block;
    left: 4px;
    top: 4px;
    width: 76px;
    height: 76px;
    margin: 0;
    background: none;
    border: 1.5px solid color-mix(in srgb, var(--c) 40%, transparent);
    transform: rotate(calc(var(--i) * 60deg)) scaleY(0.36);
    animation: none;
}
.lb-load:is([data-look="atomic"], [data-look="orbit"]) s::after {
    content: "";
    position: absolute;
    inset: -1.5px;
    border-radius: 50%;
    background: radial-gradient(4px 11px at 50% 0, var(--c) 92%, transparent);
    filter: drop-shadow(0 0 3px var(--c));
    animation: lb-spin 1.5s linear infinite;
    animation-delay: calc(var(--i) * -0.5s);
}
.lb-load[data-look="orbit"] s:nth-child(-n + 3) { transform: rotate(calc(var(--i) * 12deg - 12deg)) scaleY(calc(0.3 + var(--i) * 0.12)); }

/* ---- frames opening out from the middle ---- */
.lb-load[data-look="gallery"] s { display: none; }
.lb-load[data-look="gallery"] s:nth-child(-n + 3) {
    display: block;
    --s: 34px;
    border-radius: 2px;
    background: none;
    border: 1.5px solid var(--c);
    transform: none;
    animation: lb-pulse 2.1s ease-out infinite;
    animation-delay: calc(var(--i) * -0.7s);
}

/* the motif in the middle, by the theme's material */
.lb-load[data-style="neon"] b { filter: drop-shadow(0 0 6px var(--c)); }
.lb-load[data-style="clay"] b { animation: lb-squash 0.9s ease-in-out infinite; }
.lb-load[data-style="wire"] b { animation: lb-blink 1s steps(1) infinite; }
.lb-load[data-style="wave"] b { animation: lb-sway 1.6s ease-in-out infinite; }
.lb-load[data-style="lava"] b { filter: drop-shadow(0 0 6px #ff6a1f); }

@keyframes lb-load-in { from { opacity: 0; transform: scale(0.8); } }
@keyframes lb-spin { to { transform: rotate(1turn); } }
@keyframes lb-trail { from { opacity: 1; scale: 1.3; } to { opacity: 0.1; scale: 0.5; } }
@keyframes lb-squash-trail { from { opacity: 1; scale: 1.25 0.8; } 30% { scale: 0.85 1.15; } to { opacity: 0.12; scale: 0.5; } }
@keyframes lb-gear {
    from { transform: rotate(calc(var(--i) * 30deg)) translateY(-34px); }
    to { transform: rotate(calc(var(--i) * 30deg + 360deg)) translateY(-34px); }
}
@keyframes lb-fall {
    0% { transform: translate(0, -42px) rotate(0deg); opacity: 0; }
    15%, 80% { opacity: 1; }
    50% { transform: translate(7px, 0) rotate(140deg); }
    100% { transform: translate(-3px, 40px) rotate(280deg); opacity: 0; }
}
@keyframes lb-snow {
    0% { transform: translate(0, -42px); opacity: 0; }
    15%, 80% { opacity: 1; }
    50% { transform: translate(-5px, 0); }
    100% { transform: translate(4px, 40px); opacity: 0; }
}
@keyframes lb-rain {
    0% { transform: translateY(-40px); opacity: 0; }
    12%, 75% { opacity: 1; }
    100% { transform: translateY(40px); opacity: 0; }
}
@keyframes lb-rise {
    0% { transform: translate(0, 36px) scale(0.5); opacity: 0; }
    20% { opacity: 1; }
    60% { transform: translate(4px, -6px) scale(0.9); }
    100% { transform: translate(-3px, -44px) scale(1.1); opacity: 0; }
}
@keyframes lb-pulse { from { transform: scale(0.55); opacity: 0.9; } to { transform: scale(2.3); opacity: 0; } }
@keyframes lb-bob { 50% { transform: translateY(-5px); } }
@keyframes lb-squash { 0%, 100% { transform: scale(1, 1); } 40% { transform: scale(1.18, 0.82); } 70% { transform: scale(0.9, 1.1) translateY(-6px); } }
@keyframes lb-blink { 50% { opacity: 0.25; } }
@keyframes lb-sway { 50% { transform: rotate(-12deg) translateY(-3px); } }

@media (prefers-reduced-motion: reduce) {
    .lb-load s, .lb-load s::after, .lb-load b { animation-duration: 4s; }
}

.lb-src {
    position: absolute;
    left: 0;
    top: 0;
    width: 2px;
    height: 2px;
    opacity: 0;
    pointer-events: none;
}

.lb-vbar {
    display: flex;
    align-items: center;
    gap: 10px;
    width: min(420px, 86%);
    height: 44px;
    padding: 0 16px 0 6px;
    border-radius: 999px;
    background: color-mix(in srgb, var(--dark) 55%, transparent);
    border: 1px solid color-mix(in srgb, var(--light) 14%, transparent);
    -webkit-backdrop-filter: blur(12px);
    backdrop-filter: blur(12px);
}

.lb-vbar button {
    flex: none;
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    border: 0;
    border-radius: 50%;
    background: color-mix(in srgb, var(--light) 14%, transparent);
    color: var(--light);
    cursor: var(--cursor-pointer, pointer);
}

.lb-vbar svg { width: 16px; height: 16px; fill: currentColor; }
/* ---------- the video bar: a track, the played part, the theme's motif as the knob; each material its own ---------- */
.lb-seek {
    position: relative;
    flex: 1;
    min-width: 0;
    height: 28px;
    cursor: var(--cursor-pointer, pointer);
    touch-action: none;
    --c: var(--accent);
}

.lb-seek:focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; border-radius: 6px; }
.lb-track, .lb-fill { position: absolute; left: 0; top: 50%; height: 6px; translate: 0 -50%; border-radius: 99px; }
.lb-track { right: 0; background: color-mix(in srgb, var(--light) 18%, transparent); }
.lb-fill { width: calc(var(--p) * 100%); background: var(--c); }

.lb-knob {
    position: absolute;
    top: 50%;
    left: calc(var(--p) * 100%);
    width: 26px;
    height: 26px;
    translate: -50% -50%;
    background: var(--knob) center / 78% no-repeat, color-mix(in srgb, var(--dark) 70%, transparent);
    border: 1.5px solid var(--c);
    border-radius: 50%;
    box-shadow: 0 3px 10px rgba(0, 0, 0, 0.35);
    transition: scale 0.2s ease;
}

.lb-seek:hover .lb-knob { scale: 1.12; }

/* glass: a clear tube, the played part shimmering */
[data-style="glass"] .lb-track { background: color-mix(in srgb, var(--light) 10%, transparent); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--light) 25%, transparent); height: 8px; }
[data-style="glass"] .lb-fill { height: 8px; background: linear-gradient(90deg, color-mix(in srgb, var(--c) 40%, transparent), var(--c), color-mix(in srgb, var(--c) 40%, white)) 0 0 / 200% 100%; animation: lb-shimmer 2.4s linear infinite; }

/* neon: a lit tube on a dashed rail */
[data-style="neon"] .lb-track { height: 2px; background: repeating-linear-gradient(90deg, color-mix(in srgb, var(--c) 45%, transparent) 0 6px, transparent 6px 11px); }
[data-style="neon"] .lb-fill { height: 3px; box-shadow: 0 0 6px var(--c), 0 0 16px var(--c); }
[data-style="neon"] .lb-knob { border-radius: 6px; rotate: 45deg; background-size: 70%; box-shadow: 0 0 12px var(--c); }

/* metal: a machined groove, brushed steel filling it */
[data-style="metal"] .lb-track { height: 8px; background: color-mix(in srgb, var(--dark) 80%, black); box-shadow: inset 0 2px 3px rgba(0, 0, 0, 0.6), 0 1px 0 rgba(255, 255, 255, 0.12); }
[data-style="metal"] .lb-fill { height: 8px; background: linear-gradient(#f1f2f4, #9aa0a8 55%, #d5d8dc), repeating-linear-gradient(90deg, rgba(0, 0, 0, 0.06) 0 1px, transparent 1px 3px); background-blend-mode: multiply; }
[data-style="metal"] .lb-knob { background-color: #c9cdd2; border-color: #eef0f2; }

/* lacquer: black lacquer, a red stroke edged in gold */
[data-style="lacquer"] .lb-track { height: 7px; background: #120c0c; box-shadow: inset 0 0 0 1px #e0b55a55; }
[data-style="lacquer"] .lb-fill { height: 7px; background: linear-gradient(#e0b55a, var(--c) 35%, color-mix(in srgb, var(--c) 70%, black)); }
[data-style="lacquer"] .lb-knob { border-color: #e0b55a; background-color: #1a0f0f; }

/* stone / sand: an engraved channel, gold or warm sand poured into it */
:is([data-style="stone"], [data-style="sand"]) .lb-track { height: 9px; border-radius: 3px; background: color-mix(in srgb, #8f8268 50%, var(--dark)); box-shadow: inset 0 2px 4px rgba(0, 0, 0, 0.55), 0 1px 0 rgba(255, 255, 255, 0.15); }
:is([data-style="stone"], [data-style="sand"]) .lb-fill { height: 9px; border-radius: 3px; background: linear-gradient(#f3d58a, #c9963a); }
[data-style="sand"] .lb-fill { background: radial-gradient(circle at 30% 40%, rgba(255, 255, 255, 0.35) 1px, transparent 1.5px) 0 0 / 5px 5px, linear-gradient(#e9cf9f, #c7a06a); }
:is([data-style="stone"], [data-style="sand"]) .lb-knob { border-radius: 8px; border-color: #e7c77c; }

/* clay: a fat soft pill and a squashy ball */
[data-style="clay"] .lb-track { height: 12px; background: color-mix(in srgb, var(--light) 14%, transparent); box-shadow: inset 0 3px 5px rgba(0, 0, 0, 0.25); }
[data-style="clay"] .lb-fill { height: 12px; box-shadow: inset 0 3px 0 rgba(255, 255, 255, 0.35), inset 0 -3px 0 rgba(0, 0, 0, 0.15); }
[data-style="clay"] .lb-knob { width: 30px; height: 30px; border-width: 3px; }

/* ice: frost and a glint running along */
[data-style="ice"] .lb-track { height: 8px; background: rgba(255, 255, 255, 0.16); box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.4); }
[data-style="ice"] .lb-fill { height: 8px; background: linear-gradient(90deg, rgba(255, 255, 255, 0.5), #fff 50%, rgba(255, 255, 255, 0.5)) 0 0 / 200% 100%, var(--c); background-blend-mode: overlay; animation: lb-shimmer 3s linear infinite; }

/* paper: cut card, a thick ink outline and a hard shadow */
[data-style="paper"] .lb-track { height: 12px; border-radius: 3px; background: #fff; border: 2px solid #111; box-shadow: 3px 3px 0 #111; }
[data-style="paper"] .lb-fill { height: 12px; border-radius: 3px 0 0 3px; border: 2px solid #111; }
[data-style="paper"] .lb-knob { border: 2px solid #111; background-color: #fff; box-shadow: 3px 3px 0 #111; border-radius: 6px; }

/* wire (the terminal): blocks of text filling up, a blinking cursor for the knob */
[data-style="wire"] .lb-track { height: 12px; border-radius: 0; background: repeating-linear-gradient(90deg, color-mix(in srgb, var(--c) 18%, transparent) 0 7px, transparent 7px 9px); }
[data-style="wire"] .lb-fill { height: 12px; border-radius: 0; background: repeating-linear-gradient(90deg, var(--c) 0 7px, transparent 7px 9px); box-shadow: none; }
[data-style="wire"] .lb-knob { width: 9px; height: 18px; border: 0; border-radius: 0; background: var(--c); box-shadow: 0 0 8px var(--c); animation: lb-blink 1s steps(1) infinite; }

/* lava: molten and moving, glowing through cracks */
[data-style="lava"] .lb-track { height: 8px; background: #241b18; box-shadow: inset 0 0 0 1px #3a2a24; }
[data-style="lava"] .lb-fill { height: 8px; background: linear-gradient(90deg, #ff3d00, #ffb000, #ff6a1f, #ff3d00) 0 0 / 200% 100%; box-shadow: 0 0 10px #ff6a1f; animation: lb-shimmer 1.6s linear infinite; }
[data-style="lava"] .lb-knob { border-color: #ffb000; box-shadow: 0 0 12px #ff6a1f; }

/* the deep ocean: a wave rolling along the played part, a bubble for the knob */
[data-style="wave"] .lb-track { height: 10px; background: color-mix(in srgb, var(--c) 12%, transparent); }
[data-style="wave"] .lb-fill {
    height: 10px;
    background: var(--c);
    -webkit-mask: radial-gradient(6px 5px at 6px 0, transparent 98%, #000) 0 0 / 12px 100% repeat-x;
    mask: radial-gradient(6px 5px at 6px 0, transparent 98%, #000) 0 0 / 12px 100% repeat-x;
    animation: lb-wave 1.2s linear infinite;
}
[data-style="wave"] .lb-knob { background-color: color-mix(in srgb, var(--c) 18%, transparent); box-shadow: inset -4px -4px 8px rgba(255, 255, 255, 0.25), 0 0 10px color-mix(in srgb, var(--c) 60%, transparent); }

@keyframes lb-shimmer { to { background-position: -200% 0; } }
@keyframes lb-blink { 50% { opacity: 0; } }
@keyframes lb-wave { to { -webkit-mask-position: 12px 0; mask-position: 12px 0; } }

@media (prefers-reduced-motion: reduce) {
    .lb-fill, .lb-knob { animation: none !important; }
}

/* ---------- Between projects ----------
   The old project sinks back and blurs out; the next one's title comes up big in the middle (its letters arrive the
   way the theme's material would: glass and ice clear up, neon flickers on, stone and metal drop into place, clay
   bounces, paper and lacquer are wiped on, wire types itself, water and lava ripple in), with the theme's motif and
   trail above it. Then the device comes back, and the details a beat after it. */
.lb-stage > .lb-media,
.lb-stage > .lb-panel {
    transition: opacity 0.35s ease, filter 0.35s ease, scale 0.35s ease, translate 0.35s ease !important;
}
.lb-stage.is-out > .lb-media { opacity: 0; filter: blur(12px); scale: 0.92; }
.lb-stage.is-out > .lb-panel { opacity: 0; filter: blur(6px); translate: 28px 0; }
.lb-stage.is-in > .lb-media { transition-duration: 0.6s !important; transition-timing-function: cubic-bezier(0.2, 0.8, 0.2, 1) !important; }
.lb-stage.is-in > .lb-panel { transition-duration: 0.55s !important; transition-delay: 0.32s !important; transition-timing-function: cubic-bezier(0.2, 0.8, 0.2, 1) !important; }

.lb-intro {
    --c: var(--accent, var(--light));
    position: fixed;
    inset: 0;
    z-index: 3;
    display: grid;
    place-content: center;
    justify-items: center;
    gap: 14px;
    padding: 0 8vw;
    text-align: center;
    pointer-events: none;
    background: radial-gradient(60% 45% at 50% 50%, color-mix(in srgb, var(--c) 16%, transparent), transparent 70%);
}
.lb-intro-mark {
    position: relative;
    left: auto;
    top: auto;
    margin: 0 0 6px;
    scale: 1.15;
}
.lb-intro-num {
    margin: 0;
    font-size: var(--XS);
    font-weight: 600;
    letter-spacing: 0.32em;
    color: var(--c);
    font-variant-numeric: tabular-nums;
    animation: lb-intro-fade 0.5s 0.1s ease both;
}
.lb-intro-title {
    margin: 0;
    max-width: 16ch;
    font-family: var(--look-display, var(--poppins));
    font-size: clamp(2.4rem, 7vw, 6rem);
    font-weight: 700;
    line-height: 1.04;
    letter-spacing: -0.01em;
    color: var(--light);
    text-wrap: balance;
    text-shadow: 0 4px 30px color-mix(in srgb, var(--dark) 70%, transparent);
}
.lb-intro-word {
    display: inline-block;
    white-space: nowrap;
    margin: 0 0.14em;
}
.lb-intro-word > span {
    display: inline-block;
    animation: lb-in-glass 0.7s cubic-bezier(0.2, 0.8, 0.2, 1) both;
    animation-delay: calc(0.12s + var(--i) * 0.028s);
}
.lb-intro-line {
    width: min(240px, 40vw);
    height: 3px;
    border-radius: 3px;
    background: linear-gradient(90deg, transparent, var(--c), transparent);
    box-shadow: 0 0 12px var(--c);
    animation: lb-intro-line 0.8s 0.35s cubic-bezier(0.2, 0.8, 0.2, 1) both;
}

/* by the theme's material */
.lb-intro[data-style="neon"] .lb-intro-title { color: var(--c); text-shadow: 0 0 8px var(--c), 0 0 26px var(--c); }
.lb-intro[data-style="neon"] .lb-intro-word > span { animation-name: lb-in-neon; animation-duration: 0.8s; animation-timing-function: linear; animation-delay: calc(0.1s + var(--i) * 0.045s); }
.lb-intro:is([data-style="stone"], [data-style="metal"], [data-style="sand"]) .lb-intro-word > span { animation-name: lb-in-drop; animation-duration: 0.65s; animation-timing-function: cubic-bezier(0.3, 1.4, 0.5, 1); }
.lb-intro[data-style="sand"] .lb-intro-word > span { animation-name: lb-in-sand; }
.lb-intro[data-style="clay"] .lb-intro-word > span { animation-name: lb-in-clay; animation-duration: 0.8s; animation-timing-function: ease-out; }
.lb-intro:is([data-style="paper"], [data-style="lacquer"]) .lb-intro-title { animation: lb-in-wipe 0.9s 0.1s cubic-bezier(0.6, 0, 0.2, 1) both; }
.lb-intro:is([data-style="paper"], [data-style="lacquer"]) .lb-intro-word > span { animation: none; }
.lb-intro[data-style="wire"] .lb-intro-title { font-family: ui-monospace, Menlo, monospace; }
.lb-intro[data-style="wire"] .lb-intro-word > span { animation: lb-in-type 0.01s steps(1) both; animation-delay: calc(0.1s + var(--i) * 0.05s); }
.lb-intro:is([data-style="wave"], [data-style="lava"]) .lb-intro-word > span { animation-name: lb-in-wave; animation-duration: 0.9s; animation-delay: calc(0.1s + var(--i) * 0.04s); }
.lb-intro[data-style="lava"] .lb-intro-title { text-shadow: 0 0 18px color-mix(in srgb, #ff6a1f 60%, transparent); }
.lb-intro[data-style="ice"] .lb-intro-word > span { animation-name: lb-in-ice; }

/* leaving: the whole card lifts away */
.lb-intro-enter-active { transition: opacity 0.3s ease; }
.lb-intro-leave-active { transition: opacity 0.45s ease, translate 0.45s ease, filter 0.45s ease; }
.lb-intro-enter-from { opacity: 0; }
.lb-intro-leave-to { opacity: 0; translate: 0 -24px; filter: blur(8px); }

@keyframes lb-intro-fade { from { opacity: 0; translate: 0 8px; } }
@keyframes lb-intro-line { from { opacity: 0; scale: 0 1; } }
@keyframes lb-in-glass { from { opacity: 0; translate: 0 0.5em; filter: blur(10px); } }
@keyframes lb-in-ice { from { opacity: 0; scale: 1.3; filter: blur(8px) brightness(2); } }
@keyframes lb-in-neon { 0%, 20%, 40% { opacity: 0; } 10%, 30% { opacity: 0.8; } 50%, 100% { opacity: 1; } }
@keyframes lb-in-drop { from { opacity: 0; translate: 0 -0.8em; } 60% { opacity: 1; } }
@keyframes lb-in-sand { from { opacity: 0; translate: 0.4em 0; filter: blur(4px); letter-spacing: 0.3em; } }
@keyframes lb-in-clay { 0% { opacity: 0; scale: 0.3 0.3; } 45% { opacity: 1; scale: 1.25 0.8; } 70% { scale: 0.9 1.12; } 100% { scale: 1 1; } }
@keyframes lb-in-wipe { from { clip-path: inset(0 100% 0 0); } to { clip-path: inset(0 0 0 0); } }
@keyframes lb-in-type { from { opacity: 0; } to { opacity: 1; } }
@keyframes lb-in-wave { 0% { opacity: 0; translate: 0 0.6em; } 50% { opacity: 1; translate: 0 -0.15em; } 100% { translate: 0 0; } }

@media (prefers-reduced-motion: reduce) {
    .lb-intro-word > span, .lb-intro-title, .lb-intro-line, .lb-intro-num { animation: none !important; }
}

/* glass buttons (the glass itself: small glass in themes/shared/base.css) */
.lb-btn {
    position: absolute;
    display: grid;
    place-items: center;
    width: 52px;
    height: 52px;
    padding: 0;
    border-radius: 50%;
    color: var(--light);
    cursor: var(--cursor-pointer, pointer);
    touch-action: manipulation; /* a double tap is ours (next project), not a zoom */
}

.lb-btn svg {
    width: 22px;
    height: 22px;
}

.lb-btn:hover {
    border-color: color-mix(in srgb, var(--accent, white) 60%, transparent);
    color: var(--accent, var(--light));
}

.lb-btn:focus-visible {
    outline: 2px solid var(--accent, white);
    outline-offset: 3px;
}

.lb-close {
    top: 16px;
    right: 18px;
    width: 46px;
    height: 46px;
}

.lb-prev,
.lb-next {
    top: 50%;
    margin-top: -60px; /* centred on the stage, above the strip */
}

.lb-prev {
    left: 18px;
}

.lb-next {
    right: 18px;
}

.lb-prev:hover {
    translate: -3px 0;
}

.lb-next:hover {
    translate: 3px 0;
}

/* gallery strip */
.lb-strip {
    display: flex;
    gap: 10px;
    justify-content: safe center;
    overflow-x: auto;
    padding: 12px 4px 4px;
    scrollbar-width: none;
    translate: 0 16px;
}

.lb.shown .lb-strip {
    translate: 0 0;
}

.lb-strip::-webkit-scrollbar {
    display: none;
}

.lb-thumb {
    flex: 0 0 auto;
    width: 84px;
    height: 60px;
    padding: 0;
    border-radius: 10px;
    overflow: hidden;
    cursor: var(--cursor-pointer, pointer);
    border: 2px solid color-mix(in srgb, white 14%, transparent);
    background: color-mix(in srgb, var(--light) 6%, transparent);
    opacity: 0.55;
    transition: opacity 0.2s ease, border-color 0.2s ease, translate 0.35s cubic-bezier(0.34, 1.6, 0.5, 1) !important;
}

.lb-thumb img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    pointer-events: none;
}

.lb-thumb.video {
    position: relative;
}

.lb-thumb svg {
    position: absolute;
    inset: 0;
    margin: auto;
    width: 26px;
    height: 26px;
    fill: #fff;
    filter: drop-shadow(0 1px 4px rgba(0, 0, 0, 0.7));
}

.lb-thumb:hover {
    opacity: 0.85;
    translate: 0 -3px;
}

.lb-thumb.active {
    opacity: 1;
    border-color: var(--accent, var(--light));
    translate: 0 -4px;
}

/* tablets / phones: the panel goes under the image */
@media screen and (max-width: 900px) {
    .lb-stage {
        flex-direction: column;
        gap: 14px;
        padding: 10px 64px;
    }

    .lb-media {
        justify-content: center;
        width: 100%;
        height: auto;
        flex: 1 1 0;
        min-height: 0;
    }

    .lb-panel {
        flex: 0 1 auto;
        align-self: stretch;
        max-height: 50%;
        padding: 4px 6px;
        gap: 14px;
    }
}

@media screen and (max-width: 638px) {
    .lb {
        padding: 14px 10px 14px;
    }

    .lb-stage {
        padding: 10px 0;
    }

    .lb-stage.has-panel ~ :is(.lb-prev, .lb-next) {
        top: 27%;
    }

    .lb-prev,
    .lb-next {
        width: 42px;
        height: 42px;
    }

    .lb-prev {
        left: 8px;
    }

    .lb-next {
        right: 8px;
    }

    .lb-close {
        top: 10px;
        right: 10px;
        width: 42px;
        height: 42px;
    }

    .lb-thumb {
        width: 64px;
        height: 46px;
    }
}
</style>
