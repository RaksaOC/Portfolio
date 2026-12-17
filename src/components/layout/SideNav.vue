<template>
    <!-- The other navbar (Settings: Navigation, desktop only): a floating glass pill down the left side with an icon per
         section, names in tooltips.
         - the section on screen sits under a lens of glass on the glass. Going to another one, the lens lifts off the pill:
           it swells past the pill's edges and turns clear, glides over (stretching with its speed, the icons growing as
           it passes over them), then shrinks back down into place with a little bounce (flow())
         - settings: the middle of its right edge beads when the pill is hovered, and a drop with the gear comes out when you
           go near it (the top bar's drip, turned sideways) -->
    <nav v-if="navSide && dockDesktop" ref="navRef" class="side-nav" :class="{ shown: ui.navShown, dripping: lined }" :aria-label="$t('nav.menu')"
        :aria-hidden="!ui.navShown" @pointerenter="drip.on.bar(true)" @pointerleave="drip.on.bar(false)">
        <i class="side-glass" aria-hidden="true"></i>
        <a v-for="(l, i) in LINKS" :key="l.id" :href="`#${l.id}`" :class="{ active: i === active }" :data-tip="$t(`nav.${l.id}`)"
            data-tip-side="right" :aria-label="$t(`nav.${l.id}`)" :aria-current="i === active ? 'true' : null" :tabindex="ui.navShown ? 0 : -1">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path v-for="d in l.icon" :key="d" :d="d" /></svg>
        </a>
        <i ref="lensRef" class="lens" aria-hidden="true"></i>
        <div class="drop-zone" :class="{ live: drip.armed.value, lined, out: drip.state.value !== 'rest', open: drip.state.value === 'drop' }"
            @pointerenter="drip.on.drop(true)" @pointerleave="drip.on.drop(false)" @focusin="drip.on.focus(true)" @focusout="drip.on.focus(false)">
            <div class="drop" :style="{ clipPath: `path('${drop} Z')` }">
                <SettingsGear class="drop-gear" :tabindex="ui.navShown ? 0 : -1" />
            </div>
            <svg class="drop-edge" width="56" height="84" viewBox="0 0 56 84" aria-hidden="true">
                <path :d="drop" :style="{ d: `path('${drop}')` }" />
            </svg>
        </div>
    </nav>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import SettingsGear from './SettingsGear.vue';
import { navSide, ui } from '../../core/prefs';
import { dockDesktop } from '../../core/corner';
import { dripPath, useDrip } from '../../core/drip';
import { lenis } from '../../core/lenis';

const LINKS = [
    { id: 'home', icon: ['M3.5 11.2 12 4l8.5 7.2', 'M5.8 9.6V20h12.4V9.6', 'M9.8 20v-5.6h4.4V20'] },
    { id: 'about', icon: ['M12 12.2a4.1 4.1 0 1 0 0-8.2 4.1 4.1 0 0 0 0 8.2z', 'M4.4 20.4c.7-4 3.7-6 7.6-6s6.9 2 7.6 6'] },
    { id: 'skills', icon: ['M12 3.2 21 8l-9 4.8L3 8z', 'M3.4 12.2 12 16.8l8.6-4.6', 'M3.4 16.2 12 20.8l8.6-4.6'] },
    { id: 'projects', icon: ['m8.2 7.2-5 4.8 5 4.8', 'm15.8 7.2 5 4.8-5 4.8', 'm13.8 4.6-3.6 14.8'] },
    { id: 'experience', icon: ['M4 7.8h16a1 1 0 0 1 1 1V19a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8.800a1 1 0 0 1 1-1z', 'M8.600 7.6V5.4a1.400 1.4 0 0 1 1.400-1.400h4a1.400 1.4 0 0 1 1.400 1.400v2.200', 'M3 13h18', 'M12 11.700v2.600'] },
    { id: 'contact', icon: ['M20.800 3.400 10.400 13.800', 'M20.800 3.400 14.200 21l-3.800-7.200L3.200 10z'] },
];

// The section on screen: the last one whose top has passed the middle. While the page is on its way somewhere it is the one
// it will end at, so the lens glides there in one go instead of stopping at every section in between.
const active = ref(-1);
let bound = -1, boundTimer = 0; // a menu link was clicked (the browser scrolls those itself)
const release = () => { clearTimeout(boundTimer); if (bound >= 0) { bound = -1; onScroll(); } };
const onLink = (e) => {
    const i = LINKS.findIndex((l) => e.target.closest?.('a[href^="#"]')?.hash === `#${l.id}`);
    if (i < 0) return;
    bound = active.value = i;
    clearTimeout(boundTimer);
    boundTimer = setTimeout(release, 500);
};
const TAKEOVER = ['wheel', 'touchmove']; // the visitor scrolls on by hand
const onScroll = () => {
    if (bound >= 0) { // until the page stands still
        clearTimeout(boundTimer);
        boundTimer = setTimeout(release, 180);
        return;
    }
    const ahead = lenis.isScrolling === 'smooth' ? lenis.targetScroll - scrollY : 0;
    let at = -1;
    LINKS.forEach((l, i) => {
        const el = document.getElementById(l.id);
        const box = (l.id === 'about' || l.id === 'contact' ? el?.parentElement : el)?.getBoundingClientRect();
        if (box && box.top - ahead < innerHeight * 0.5) at = i;
    });
    active.value = at;
};

/* ---------- the lens over the current section ---------- */
const STEP = 46, PAD = 7, SIZE = 40, LIFT = 0.85; // lifted, it is SIZE * (1 + LIFT) across: wider than the 60px pill
const navRef = ref(null), lensRef = ref(null);
const place = { y: 0, v: 0 }, lift = { y: 0, v: 0 };
let shownAs = 0, raf = 0, then = 0;
const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const goal = () => PAD + STEP / 2 + Math.max(active.value, 0) * STEP;
const pull = (o, to, k, c, dt) => { o.v += ((to - o.y) * k - o.v * c) * dt; o.y += o.v * dt; };
function draw() {
    const el = lensRef.value;
    if (!el) return;
    const up = Math.max(lift.y, -0.2), d = SIZE * (1 + LIFT * up), fast = Math.min(0.42, Math.abs(place.v) / 1500);
    const w = d * (1 - fast * 0.42), h = d * (1 + fast), clear = Math.min(1, Math.max(0, up));
    Object.assign(el.style, { width: `${w.toFixed(1)}px`, height: `${h.toFixed(1)}px`, left: `${(30 - w / 2).toFixed(1)}px`, top: `${(place.y - h / 2).toFixed(1)}px`, opacity: shownAs.toFixed(3) });
    el.style.setProperty('--up', clear.toFixed(3));
    el.classList.toggle('lifted', clear > 0.05);
    if (clear > 0.05) { // the lens's map keeps its size
        const map = document.getElementById('lift-map');
        map?.setAttribute('width', w.toFixed(1));
        map?.setAttribute('height', h.toFixed(1));
    }
    navRef.value?.querySelectorAll('a > svg').forEach((svg, i) => { // what is under the lens is magnified
        const near = Math.max(0, 1 - Math.abs(PAD + STEP / 2 + i * STEP - place.y) / 44);
        svg.style.transform = clear > 0.01 && near ? `scale(${(1 + 0.42 * clear * near * near * (3 - 2 * near)).toFixed(3)})` : '';
    });
}
function flow(now) {
    const to = goal(), on = active.value >= 0 ? 1 : 0;
    let left = Math.min(0.05, (now - then) / 1000 || 0.016);
    then = now;
    for (; left > 0; left -= 0.006) {
        const dt = Math.min(0.006, left), far = Math.abs(to - place.y);
        const up = far > 9 || (lift.y > 0.3 && Math.abs(lenis.velocity) > 14); // it stays up while the page is still rushing by
        pull(lift, up ? 1 : 0, up ? 330 : 190, up ? 26 : 17, dt); // up quickly, down with a bounce
        const free = Math.min(1, 0.12 + Math.max(0, lift.y) * 1.25); // it has to come off the pill before it can glide
        pull(place, place.y + (to - place.y) * free, 135, 19, dt);
        shownAs += (on - shownAs) * Math.min(1, dt * 12);
    }
    draw();
    const rest = Math.abs(place.y - to) < 0.15 && Math.abs(place.v) < 1.5 && Math.abs(lift.y) < 0.004 && Math.abs(lift.v) < 0.05 && Math.abs(shownAs - on) < 0.01;
    if (rest) { Object.assign(place, { y: to, v: 0 }); Object.assign(lift, { y: 0, v: 0 }); shownAs = on; draw(); }
    raf = rest ? 0 : requestAnimationFrame(flow);
}
const go = () => {
    if (still || shownAs < 0.02) { // straight there: reduced motion, or it wasn't showing yet
        Object.assign(place, { y: goal(), v: 0 });
        if (still) { shownAs = active.value >= 0 ? 1 : 0; draw(); return; }
    }
    if (!raf) { then = performance.now(); raf = requestAnimationFrame(flow); }
};
watch(active, go);
watch(lensRef, (el) => { if (el) draw(); }); // switched on in Settings

/* ---------- settings: a drop on the right edge of the pill ---------- */
// flat on the edge, a soft bead while the pill is hovered, a full drop when you go near it (shapes: core/drip.js)
const drip = useDrip(computed(() => ui.navShown)), lined = ref(false);
const drop = computed(() => dripPath(drip.state.value, (u, v) => `${v} ${u}`));
let lineTimer = 0;
watch(() => drip.state.value !== 'rest', (out) => { // the pill lends that stretch of its edge to the drop, and takes it back once it lies flat again
    clearTimeout(lineTimer);
    if (out) lined.value = true;
    else lineTimer = setTimeout(() => { lined.value = false; }, 420);
});

onMounted(() => { onScroll(); go(); window.addEventListener('scroll', onScroll, { passive: true }); document.addEventListener('click', onLink, true); for (const e of TAKEOVER) window.addEventListener(e, release, { passive: true }); });
onBeforeUnmount(() => { window.removeEventListener('scroll', onScroll); document.removeEventListener('click', onLink, true); for (const e of TAKEOVER) window.removeEventListener(e, release); clearTimeout(boundTimer); cancelAnimationFrame(raf); clearTimeout(lineTimer); });
</script>

<style scoped>
.side-nav {
    position: fixed;
    left: 22px;
    top: 50%;
    z-index: 100;
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 7px;
    opacity: 0;
    pointer-events: none;
    translate: -70px -50%;
    transition: opacity 0.3s ease, translate 0.7s cubic-bezier(0.34, 1.45, 0.45, 1) !important;
}

.side-nav.shown {
    opacity: 1;
    pointer-events: auto;
    translate: 0 -50%;
}

.side-nav a {
    position: relative;
    width: 46px;
    height: 46px;
    display: grid;
    place-items: center;
    border-radius: 50%;
    color: var(--light);
}

.side-nav a svg {
    width: 22px;
    height: 22px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.7;
    stroke-linecap: round;
    stroke-linejoin: round;
    transition: scale 0.35s cubic-bezier(0.34, 1.6, 0.5, 1) !important;
}

.side-nav a:hover svg {
    scale: 1.16;
}

.side-nav a.active {
    color: color-mix(in srgb, var(--accent, white) 70%, var(--light));
}

.side-nav a:focus-visible {
    outline: 2px solid var(--accent, white);
    outline-offset: -3px;
}

/* the pill itself. A layer of its own, not the nav: glass inside glass would see nothing through its parent */
.side-glass {
    position: absolute;
    inset: 0;
    border-radius: 30px;
    background: color-mix(in srgb, var(--light) 5%, transparent);
    -webkit-backdrop-filter: blur(var(--glass-blur, 2px)) saturate(var(--glass-sat, 170%));
    backdrop-filter: var(--lg-url, url(#liquid-glass)) blur(var(--glass-blur, 2px)) saturate(var(--glass-sat, 170%)) brightness(1.06);
    box-shadow: 0 10px 28px rgba(0, 0, 0, 0.26);
}

/* its edge; the middle of the right side opens while the drop hangs there */
.side-glass::after {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: inherit;
    border: 1px solid color-mix(in srgb, white calc(var(--glass-edge, 0.12) * 220%), transparent);
    box-shadow: inset 0 1px 0 color-mix(in srgb, white calc(var(--glass-edge, 0.12) * 420%), transparent);
}

.dripping .side-glass::after {
    --hole: linear-gradient(#000, #000) left / calc(100% - 3px) 100% no-repeat,
        linear-gradient(#000 calc(50% - 42px), transparent 0 calc(50% + 42px), #000 0) right / 3px 100% no-repeat;
    -webkit-mask: var(--hole);
    mask: var(--hole);
}

/* At rest: a tinted lens lying on the pill. --up (0-1) is how far it is lifted off it: the tint clears, the rim brightens,
   its shadow falls further, and the icons and the page bend at its edge. Over the icons, so it really refracts them */
.lens {
    --up: 0;
    position: absolute;
    z-index: 1;
    border-radius: 999px;
    opacity: 0;
    pointer-events: none;
    background: linear-gradient(155deg, color-mix(in srgb, white calc(16% + var(--up) * 8%), transparent), transparent 56%),
        color-mix(in srgb, var(--accent, white) calc(19% - var(--up) * 15%), transparent);
    -webkit-backdrop-filter: brightness(1.18) saturate(var(--glass-sat, 170%));
    backdrop-filter: brightness(1.18) saturate(var(--glass-sat, 170%));
    box-shadow:
        inset 0 0 0 1px color-mix(in srgb, white calc(22% + var(--up) * 22%), transparent),
        inset 1.5px 2px 2px -1px color-mix(in srgb, white calc(60% + var(--up) * 35%), transparent),
        inset -1.5px -2px 2px -1px color-mix(in srgb, var(--accent, white) 60%, transparent),
        inset 0 0 calc(4px + var(--up) * 12px) color-mix(in srgb, white calc(8% + var(--up) * 16%), transparent),
        0 calc(2px + var(--up) * 10px) calc(6px + var(--up) * 22px) rgba(0, 0, 0, calc(0.16 + var(--up) * 0.2));
    transition: none !important;
}

.lens.lifted {
    backdrop-filter: var(--lg-lift, url(#liquid-lift)) brightness(1.14) saturate(var(--glass-sat, 170%));
}

/* ---------- the settings drop ---------- */
.drop-zone { /* from the pill's inner margin to past the drop */
    position: absolute;
    left: 53px;
    top: calc(50% - 46px);
    width: 62px;
    height: 92px;
    pointer-events: none; /* asleep until the pointer has been in the pill */
}

.drop-zone.live {
    pointer-events: auto;
}

/* x = 0.5 of the drawing is the centre of the pill's border */
.drop,
.drop-edge {
    position: absolute;
    left: 6px;
    top: 4px;
    width: 56px; /* room for the spring to overshoot */
    height: 84px;
    pointer-events: none;
}

.drop {
    background: color-mix(in srgb, var(--light) 5%, transparent);
    -webkit-backdrop-filter: blur(var(--glass-blur, 2px)) saturate(var(--glass-sat, 170%));
    backdrop-filter: var(--lg-url, url(#liquid-glass)) blur(var(--glass-blur, 2px)) saturate(var(--glass-sat, 170%)) brightness(1.06);
    transition: clip-path 0.38s cubic-bezier(0.4, 0, 0.2, 1) !important;
}

.drop-edge path {
    fill: none;
    stroke: color-mix(in srgb, white calc(var(--glass-edge, 0.12) * 220%), transparent);
    stroke-width: 1;
    transition: d 0.38s cubic-bezier(0.4, 0, 0.2, 1) !important;
}

/* out with a springy overshoot, back without one */
.out .drop { transition: clip-path 0.75s cubic-bezier(0.3, 1.7, 0.45, 1) !important; }
.out .drop-edge path { transition: d 0.75s cubic-bezier(0.3, 1.7, 0.45, 1) !important; }

.drop-edge { overflow: visible; opacity: 0; }
.lined .drop-edge { opacity: 1; }

.drop-gear {
    position: absolute !important;
    left: 5px;
    top: 50%;
    translate: 0 -50%;
    width: 32px !important;
    height: 32px !important;
    opacity: 0;
    transition: opacity 0.15s ease !important;
}

.open .drop-gear {
    opacity: 1;
    pointer-events: auto;
    transition: opacity 0.25s ease 0.15s !important;
}

@media screen and (max-height: 520px) {
    .side-nav { scale: 0.8; transform-origin: 0 50%; }
}
</style>
