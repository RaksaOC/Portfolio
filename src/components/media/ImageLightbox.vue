<template>
    <!--
        Full-screen image viewer for project screenshots.
        - opens with a "genie" effect: the image pours out of the thumbnail that was clicked (and back into it)
        - blurred page behind; glass ‹ › buttons at the sides, a gallery strip of the other shots below
        - the project's details sit to the right of every shot (under it on phones), laid out as plain text:
          overview, organisation, role, platform, users, highlights, stack, links, plus the shot's own
          caption when it has one (projects.details.<key>.shots). They pour out of / back into the
          thumbnail with the same genie as the image
        - close: click the backdrop, the × (top right) or Esc; ← / → and swipes navigate
    -->
    <div v-if="mounted" class="lb" :class="{ shown }" role="dialog" aria-modal="true"
        :aria-label="lightbox.title || 'Gallery'" data-lenis-prevent @click.self="close">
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

        <div class="lb-stage" :class="{ 'has-panel': !!project }" @click.self="close">
            <div ref="mediaRef" class="lb-media" @click.self="close" @pointerdown="onSwipeStart" @pointerup="onSwipeEnd">
                <!-- each shot in a frame that suits it: designed art and covers plain, raw screenshots in a Mac window,
                     tall ones in a phone, videos in a laptop turned a little in space (or a phone, when the video is tall) -->
                <div ref="imgRef" :key="current" class="lb-frame" :class="`f-${frame}`">
                    <div class="lb-tilt">
                        <div class="lb-device">
                            <div v-if="frame === 'window'" class="lb-bar" aria-hidden="true"><i></i><i></i><i></i><span>{{ lightbox.title }}</span></div>
                            <i v-if="frame === 'phone'" class="lb-island" aria-hidden="true"></i>
                            <video v-if="isVideo(current)" class="lb-img" :src="current" :poster="posterOf(current)"
                                :autoplay="!reduce" muted controls playsinline preload="metadata" @loadedmetadata="onMedia"></video>
                            <img v-else class="lb-img" :src="current" :alt="imgAlt" draggable="false" @load="onMedia">
                        </div>
                        <div v-if="frame === 'laptop'" class="lb-deck" aria-hidden="true"><i></i></div>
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
                        <dt>
                            <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICONS[f.key]" /></svg>
                            {{ $t(`projects.fields.${f.key}`) }}
                        </dt>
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
                            <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICONS.check" /></svg>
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

        <template v-if="lightbox.images.length > 1">
            <button type="button" class="lb-btn lb-prev" aria-label="Previous image" @click="go(-1)">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"
                    stroke-linejoin="round" aria-hidden="true">
                    <path d="M15 6l-6 6 6 6" />
                </svg>
            </button>
            <button type="button" class="lb-btn lb-next" aria-label="Next image" @click="go(1)">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"
                    stroke-linejoin="round" aria-hidden="true">
                    <path d="M9 6l6 6-6 6" />
                </svg>
            </button>

            <div ref="stripRef" class="lb-strip" @click.self="close">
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
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { lightbox, isVideo, posterOf } from '../../core/lightbox';
import { BUILT_AT } from '../../data/projects';
import { lenis } from '../../core/lenis';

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
let natWait = null;
function onMedia(e) {
    const el = e.target, w = el.naturalWidth || el.videoWidth, h = el.naturalHeight || el.videoHeight;
    if (w && h) nat.value = { w, h, src: el.currentSrc ? current.value : current.value };
    natWait?.(); natWait = null;
}
const mediaReady = () => (nat.value.src === current.value ? Promise.resolve() : new Promise((r) => { natWait = r; setTimeout(r, 1500); }));
const frame = computed(() => {
    const src = current.value, p = project.value;
    if (!src || nat.value.src !== src && !isVideo(src) && p?.frame !== 'none') { /* not loaded yet: decided below once it is */ }
    const tall = nat.value.src === src && nat.value.h > nat.value.w * 1.15;
    if (isVideo(src)) return tall ? 'phone' : 'laptop';
    if (!p || p.frame === 'none' || src === (p.mainImage || p.image?.[0])) return 'none'; // covers and store art are designed already
    return tall ? 'phone' : 'window';
});
// room each frame takes around the shot [extra width, extra height] and how much of the box it may fill (the laptop is
// turned, so it needs space for its corners and its keyboard)
const ROOM = { none: [0, 0, 1], window: [2, 32, 1], phone: [26, 26, 0.94], laptop: [30, 36, 0.86] };
function fit() {
    const box = mediaRef.value, el = imgRef.value?.querySelector('.lb-img');
    if (!box || !el) return;
    const [ew, eh, k] = ROOM[frame.value], { w, h } = nat.value;
    let sc = Math.min((box.clientWidth * k - ew) / w, (box.clientHeight * k - eh) / h);
    if (!isVideo(current.value)) sc = Math.min(sc, 1);
    el.style.width = `${Math.max(40, w * sc).toFixed(1)}px`;
    el.style.height = `${Math.max(40, h * sc).toFixed(1)}px`;
}
watch([frame, nat], () => nextTick(fit));
const onResize = () => fit();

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

async function measure() {
    if (!imgRef.value) return null;
    await mediaReady();
    await nextTick();
    fit();
    return imgRef.value?.getBoundingClientRect();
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
    mounted.value = true;
    lenis.stop();
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    await nextTick();
    const img = imgRef.value;
    const panelEl = panelRef.value;
    img.style.opacity = '0';
    if (panelEl) panelEl.style.opacity = '0';
    await measure();
    requestAnimationFrame(() => { shown.value = true; });
    scrollThumb();
    closeRef.value?.focus({ preventScroll: true });
    const from = lightbox.origin;
    img.style.opacity = '';
    if (panelEl) panelEl.style.opacity = '';
    if (!from || reduce) return;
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
    if (img && from && !reduce) {
        busy = true;
        // the details go first, the image follows them in
        await Promise.all([panelEl && pourIn(panelEl, from), pourIn(img, from, panelEl ? 70 : 0)]);
        busy = false;
    } else {
        await new Promise((r) => setTimeout(r, 250));
    }
    mounted.value = false;
    lightbox.open = false;
    lenis.start();
    window.removeEventListener('keydown', onKey);
    window.removeEventListener('resize', onResize);
}

/* ---------- Navigation ---------- */
async function go(step) {
    const n = lightbox.images.length;
    if (!step || n < 2 || busy) return;
    lightbox.index = (lightbox.index + step + n) % n;
    scrollThumb();
    await nextTick();
    const el = imgRef.value;
    if (el) el.style.opacity = '0';
    await mediaReady();
    await nextTick();
    fit();
    if (imgRef.value) imgRef.value.style.opacity = '';
    if (reduce) return;
    const dir = step > 0 ? 1 : -1;
    imgRef.value?.animate(
        [{ opacity: 0, transform: `translateX(${dir * 60}px) scale(0.97)` }, { opacity: 1, transform: 'none' }],
        { duration: 380, easing: 'cubic-bezier(0.34, 1.3, 0.5, 1)' },
    );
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
    else if (e.target instanceof HTMLVideoElement) return; // the arrows seek in a focused video
    else if (e.key === 'ArrowRight') go(1);
    else if (e.key === 'ArrowLeft') go(-1);
};

let swipeX = null;
const onSwipeStart = (e) => { swipeX = e.target instanceof HTMLVideoElement ? null : e.clientX; }; // not while scrubbing
const onSwipeEnd = (e) => {
    if (swipeX == null) return;
    const dx = e.clientX - swipeX;
    swipeX = null;
    if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
};

watch(() => lightbox.open, (open) => { if (open && !mounted.value) openFx(); else if (!open && mounted.value) close(); }); // closed from outside too (the AI chat)
onBeforeUnmount(() => { window.removeEventListener('keydown', onKey); window.removeEventListener('resize', onResize); });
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
    gap: 3px;
}

.lb-field dt {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: var(--XXS);
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--gray-light);
}

.lb-field dt svg {
    color: var(--accent, var(--light));
}

.lb-field dd {
    margin: 0 0 0 24px;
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

.lb-list li svg {
    margin-top: 2px;
    color: var(--accent, var(--light));
    stroke-width: 2.4;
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
    cursor: pointer;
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
    background: #000;
}

.lb-device {
    position: relative;
}

/* plain: designed art as it is */
.f-none .lb-img {
    border-radius: 14px;
    box-shadow: 0 30px 80px rgba(0, 0, 0, 0.45);
    background: none;
}

/* a Mac window: title bar with the three lights */
.f-window .lb-device {
    border-radius: 12px;
    overflow: hidden;
    background: #232327;
    border: 1px solid rgba(255, 255, 255, 0.1);
    box-shadow: 0 30px 80px rgba(0, 0, 0, 0.5);
}

.lb-bar {
    position: relative;
    display: flex;
    align-items: center;
    gap: 8px;
    height: 30px;
    padding: 0 13px;
    background: linear-gradient(#34343a, #2a2a2f);
    border-bottom: 1px solid rgba(0, 0, 0, 0.5);
}

.lb-bar i {
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background: #ff5f57;
    box-shadow: inset 0 0 0 0.5px rgba(0, 0, 0, 0.25);
}

.lb-bar i:nth-child(2) { background: #febc2e; }
.lb-bar i:nth-child(3) { background: #28c840; }

.lb-bar span {
    position: absolute;
    left: 50%;
    translate: -50% 0;
    font-size: 12px;
    font-weight: 500;
    color: #a9a9b2;
    white-space: nowrap;
}

:root[data-theme="light"] .f-window .lb-device { background: #ececef; border-color: rgba(0, 0, 0, 0.12); }
:root[data-theme="light"] .lb-bar { background: linear-gradient(#f2f2f4, #e3e3e7); border-bottom-color: rgba(0, 0, 0, 0.12); }
:root[data-theme="light"] .lb-bar span { color: #6b6b74; }

/* a phone: black bezel, rounded, the island at the top */
.f-phone { perspective: 1800px; }
.f-phone .lb-tilt { animation: lb-float-phone 7s ease-in-out infinite; }
.f-phone .lb-device {
    padding: 12px;
    border-radius: 46px;
    background: #0b0b0d;
    box-shadow: 0 0 0 2px #3b3c41, 0 0 0 3px #17171a, 0 40px 90px rgba(0, 0, 0, 0.55);
}

.f-phone .lb-img { border-radius: 35px; }

.lb-island {
    position: absolute;
    z-index: 1;
    top: 22px;
    left: 50%;
    translate: -50% 0;
    width: 27%;
    height: 24px;
    border-radius: 20px;
    background: #000;
    pointer-events: none;
}

/* a laptop, floating and turned a little: the lid, its black bezel and camera, and the keyboard deck coming
   towards us in perspective */
.f-laptop { perspective: 1700px; }
.f-laptop .lb-tilt {
    transform-style: preserve-3d;
    transform: rotateX(8deg) rotateY(-17deg) rotateZ(0.8deg);
    animation: lb-float 8s ease-in-out infinite;
}

.f-laptop .lb-device {
    padding: 14px 14px 20px;
    border-radius: 18px 18px 6px 6px;
    background: #0c0c0e;
    box-shadow: 0 0 0 2px #45474d, 0 0 0 3px #1b1c1f, 30px 50px 90px rgba(0, 0, 0, 0.5);
}

.f-laptop .lb-device::before {
    content: "";
    position: absolute;
    top: 5px;
    left: 50%;
    width: 5px;
    height: 5px;
    margin-left: -2.5px;
    border-radius: 50%;
    background: #2a2d33;
    box-shadow: inset 0 0 1px #5d6670;
}

.f-laptop .lb-img { border-radius: 3px; }

.lb-deck {
    position: relative;
    width: 116%;
    margin-left: -8%;
    height: 260px;
    transform-origin: top center;
    transform: rotateX(68deg);
    border-radius: 6px 6px 22px 22px;
    background: linear-gradient(#d4d7dc, #a9adb4 70%, #8d9198);
    box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.6);
}

/* the keys and the trackpad */
.lb-deck i {
    position: absolute;
    inset: 8% 9% 42%;
    border-radius: 6px;
    background: repeating-linear-gradient(90deg, #26282c 0 5.2%, #9ea2a9 5.2% 5.8%), #26282c;
    -webkit-mask: repeating-linear-gradient(#000 0 15%, transparent 15% 20%);
    mask: repeating-linear-gradient(#000 0 15%, transparent 15% 20%);
}

.lb-deck::after {
    content: "";
    position: absolute;
    left: 34%;
    right: 34%;
    top: 63%;
    bottom: 8%;
    border-radius: 8px;
    background: #b8bcc3;
    box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.12);
}

@keyframes lb-float {
    0%, 100% { transform: rotateX(8deg) rotateY(-17deg) rotateZ(0.8deg) translateY(0); }
    50% { transform: rotateX(6deg) rotateY(-13deg) rotateZ(0.3deg) translateY(-10px); }
}

@keyframes lb-float-phone {
    0%, 100% { transform: rotateY(-9deg) rotateX(3deg) translateY(0); }
    50% { transform: rotateY(-5deg) rotateX(2deg) translateY(-8px); }
}

@media (prefers-reduced-motion: reduce) {
    .f-laptop .lb-tilt, .f-phone .lb-tilt { animation: none; }
}

@media screen and (max-width: 638px) {
    .f-laptop .lb-tilt { transform: rotateX(6deg) rotateY(-10deg); animation: none; }
    .f-phone .lb-tilt { animation: none; }
    .lb-deck { height: 110px; }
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
    cursor: pointer;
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
    cursor: pointer;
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
