<template>
    <!-- The other navbar (Settings: Navigation, desktop only): a floating glass pill down the left side with an icon per
         section, names in tooltips.
         - the section on screen sits under a capsule of glass on the glass. Going to another one, the lens lifts off the pill:
           it swells past the pill's edges and turns clear, glides over (stretching with its speed, the icons growing as
           it passes over them, the pill's rim bending and lighting up under it), then shrinks back down into place with a
           little bounce (flow()). It can be dragged too: let go and the page goes to the section under it
         - settings: the middle of its right edge beads when the pill is hovered, and a drop with the gear comes out when you
           go near it (the top bar's drip, turned sideways) -->
    <nav v-if="navSide && dockDesktop" ref="navRef" class="side-nav" :class="{ shown: ui.navShown, dripping: lined, dragging }" :aria-label="$t('nav.menu')"
        :aria-hidden="!ui.navShown" @pointerenter="drip.on.bar(true)" @pointerleave="drip.on.bar(false)"
        @pointerdown="onDown" @pointermove="onMove" @pointerup="onUp" @pointercancel="onUp" @click.capture="onClick" @dragstart.prevent>
        <i class="side-glass" aria-hidden="true"></i>
        <i class="side-rim" aria-hidden="true"></i>
        <a v-for="(l, i) in LINKS" :key="l.id" :href="`#${l.id}`" :class="{ active: i === active }" :data-tip="$t(`nav.${l.id}`)"
            data-tip-side="right" draggable="false" :aria-label="$t(`nav.${l.id}`)" :aria-current="i === active ? 'true' : undefined" :tabindex="ui.navShown ? 0 : -1">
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

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import SettingsGear from './SettingsGear.vue';
import { navSide, ui } from '../../state/prefs';
import { dockDesktop } from '../../state/corner';
import { dripPath, useDrip } from '../../effects/drip';
import { lenis } from '../../services/lenis';

const LINKS = [
    { id: 'home', icon: ['M3.5 11.2 12 4l8.5 7.2', 'M5.8 9.6V20h12.4V9.6', 'M9.8 20v-5.6h4.4V20'] },
    { id: 'about', icon: ['M12 12.2a4.1 4.1 0 1 0 0-8.2 4.1 4.1 0 0 0 0 8.2z', 'M4.4 20.4c.7-4 3.7-6 7.6-6s6.9 2 7.6 6'] },
    { id: 'skills', icon: ['m8.2 7.2-5 4.8 5 4.8', 'm15.8 7.2 5 4.8-5 4.8', 'm13.8 4.6-3.6 14.8'] },
    { id: 'projects', icon: ['M12 3.2 21 8l-9 4.8L3 8z', 'M3.4 12.2 12 16.8l8.6-4.6', 'M3.4 16.2 12 20.8l8.6-4.6'] },
    { id: 'experience', icon: ['M4 7.8h16a1 1 0 0 1 1 1V19a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8.800a1 1 0 0 1 1-1z', 'M8.600 7.6V5.4a1.400 1.4 0 0 1 1.400-1.400h4a1.400 1.4 0 0 1 1.400 1.400v2.200', 'M3 13h18', 'M12 11.700v2.600'] },
    { id: 'contact', icon: ['M20.800 3.400 10.400 13.800', 'M20.800 3.400 14.200 21l-3.800-7.200L3.200 10z'] },
];

// The section on screen: the last one whose top has passed the middle. While the page is on its way somewhere it is the one
// it will end at, so the lens glides there in one go instead of stopping at every section in between.
const active = ref(-1);
let bound = -1, boundTimer = 0; // a menu link was clicked (the browser scrolls those itself)
const release = () => { clearTimeout(boundTimer); if (bound >= 0) { bound = -1; onScroll(); } };
const onLink = (e: PointerEvent) => {
    const i = LINKS.findIndex((l) => (e.target! as HTMLElement).closest?.<HTMLAnchorElement>('a[href^="#"]')?.hash === `#${l.id}`);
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
const STEP = 46, PAD = 11; // PAD: the pill's top and bottom padding, so the capsule at either end sits as far from the pill's edge as at its sides (7px)
const REST = [46, 54], UP = [76, 98]; // the capsule's width and height lying on the pill, and lifted: wider than the 60px pill
const navRef = ref<HTMLElement | null>(null), lensRef = ref<HTMLElement | null>(null);
const place = { y: 0, v: 0 }, lift = { y: 0, v: 0 };
let shownAs = 0, raf = 0, then = 0;
const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const FIRST = PAD + STEP / 2, LAST = FIRST + (LINKS.length - 1) * STEP;
let dragY: number | null = null; // the pointer, while the lens is being dragged
const dragging = ref(false); // no tooltips or settings bead meanwhile
const goal = () => dragY ?? FIRST + Math.max(active.value, 0) * STEP;
const pull = (o: { y: number; v: number }, to: number, k: number, c: number, dt: number) => { o.v += ((to - o.y) * k - o.v * c) * dt; o.y += o.v * dt; };
function draw() {
    const el = lensRef.value;
    if (!el) return;
    const up = Math.max(lift.y, -0.2), fast = Math.min(0.42, Math.abs(place.v) / 1500);
    const w = (REST[0] + (UP[0] - REST[0]) * up) * (1 - fast * 0.3), h = (REST[1] + (UP[1] - REST[1]) * up) * (1 + fast * 0.6), clear = Math.min(1, Math.max(0, up));
    Object.assign(el.style, { width: `${w.toFixed(1)}px`, height: `${h.toFixed(1)}px`, left: `${(30 - w / 2).toFixed(1)}px`, top: `${(place.y - h / 2).toFixed(1)}px`, opacity: shownAs.toFixed(3) });
    el.style.setProperty('--up', clear.toFixed(3));
    navRef.value?.style.setProperty('--ly', `${place.y.toFixed(1)}px`); // the pill lights up and its rim bends under a lifted lens
    navRef.value?.style.setProperty('--lw', `${(w / 2 + 16).toFixed(1)}px`);
    navRef.value?.style.setProperty('--lh', `${(h / 2 + 46).toFixed(1)}px`);
    navRef.value?.style.setProperty('--lu', (clear * shownAs).toFixed(3));
    navRef.value?.style.setProperty('--hw', `${(w / 2 * clear * shownAs).toFixed(1)}px`); // the frost clears under a lifted lens
    navRef.value?.style.setProperty('--hh', `${(h / 2 * clear * shownAs).toFixed(1)}px`);
    el.classList.toggle('lifted', clear > 0.05);
    if (clear > 0.05) { // the lens's map keeps its size
        const map = document.getElementById('lift-map');
        map?.setAttribute('width', w.toFixed(1));
        map?.setAttribute('height', h.toFixed(1));
    }
    navRef.value?.querySelectorAll<SVGElement>('a > svg').forEach((svg, i) => { // what is under the lens is magnified
        const near = Math.max(0, 1 - Math.abs(FIRST + i * STEP - place.y) / 44);
        svg.style.transform = clear > 0.01 && near ? `scale(${(1 + 0.42 * clear * near * near * (3 - 2 * near)).toFixed(3)})` : '';
    });
}
function flow(now: number) {
    const to = goal(), on = active.value >= 0 ? 1 : 0;
    let left = Math.min(0.05, (now - then) / 1000 || 0.016);
    then = now;
    for (; left > 0; left -= 0.006) {
        const dt = Math.min(0.006, left), far = Math.abs(to - place.y);
        const held = dragY !== null;
        const up = held || far > 9 || (lift.y > 0.3 && Math.abs(lenis.velocity) > 14); // it stays up while the page is still rushing by
        pull(lift, up ? 1 : 0, up ? 330 : 190, up ? 26 : 17, dt); // up quickly, down with a bounce
        const free = Math.min(1, 0.12 + Math.max(0, lift.y) * 1.25); // it has to come off the pill before it can glide
        if (held) pull(place, to, 520, 40, dt); // under the pointer, a touch behind it
        else pull(place, place.y + (to - place.y) * free, 135, 19, dt);
        shownAs += (on - shownAs) * Math.min(1, dt * 12);
    }
    draw();
    const rest = dragY === null && Math.abs(place.y - to) < 0.15 && Math.abs(place.v) < 1.5 && Math.abs(lift.y) < 0.004 && Math.abs(lift.v) < 0.05 && Math.abs(shownAs - on) < 0.01;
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

/* ---------- dragging the lens ---------- */
// press anywhere on the pill and slide: the lens lifts and follows; let go and it settles on the nearest section and the page
// goes there (the same as clicking that icon)
let press: { id: number; y0: number } | null = null, swallow = false;
const onDown = (e: PointerEvent) => {
    if (e.button !== 0 || !ui.navShown || (e.target! as HTMLElement).closest?.('.drop-zone')) return;
    press = { id: e.pointerId, y0: e.clientY };
};
const toY = (clientY: number) => { // into the pill's own pixels (it is scaled down on short screens)
    const nav = navRef.value, box = nav!.getBoundingClientRect();
    return Math.min(LAST, Math.max(FIRST, (clientY - box.top) * (nav!.offsetHeight / box.height)));
};
const onMove = (e: PointerEvent) => {
    if (!press || e.pointerId !== press.id) return;
    if (dragY === null) {
        if (Math.abs(e.clientY - press.y0) < 5) return;
        navRef.value!.setPointerCapture(e.pointerId);
        if (shownAs < 0.02) Object.assign(place, { y: toY(press.y0), v: 0 });
        dragging.value = true;
    }
    dragY = toY(e.clientY);
    go();
};
const onUp = (e: PointerEvent) => {
    if (!press || e.pointerId !== press.id) return;
    press = null;
    if (dragY === null) return; // a plain click: the link takes it
    const i = Math.round((dragY - FIRST) / STEP);
    dragY = null;
    dragging.value = false;
    if (e.type === 'pointerup') navRef.value!.querySelectorAll('a')[i]?.click();
    swallow = true; // the click the browser sends after the drag isn't one
    setTimeout(() => { swallow = false; }, 0);
    go();
};
const onClick = (e: Event) => { if (swallow && e.isTrusted) { e.preventDefault(); e.stopPropagation(); swallow = false; } };
watch(lensRef, (el) => { if (el) draw(); }); // switched on in Settings

/* ---------- settings: a drop on the right edge of the pill ---------- */
// flat on the edge, a soft bead while the pill is hovered, a full drop when you go near it (shapes: effects/drip.ts)
const drip = useDrip(computed(() => ui.navShown && !dragging.value)), lined = ref(false); // not while the lens is dragged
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
    --ly: 0px;
    --lu: 0;
    position: fixed;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
    left: 22px;
    top: 50%;
    z-index: 100;
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 11px 7px; /* the ends: see PAD */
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

/* the drag is the only thing going on: no tooltips */
.side-nav.dragging a::before,
.side-nav.dragging a::after {
    opacity: 0 !important;
    transition: none !important;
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
    /* a clear window where the lifted lens is, so it shows the page, not the frost (zero-sized at rest) */
    --window: radial-gradient(var(--hw, 0px) var(--hh, 0px) at 50% var(--ly), transparent 70%, #000 100%);
    -webkit-mask: var(--window);
    mask: var(--window);
}

/* under a lifted lens the pill catches its light: a glow and a brighter, accent-tinted rim around it, which the lens's
   own refraction then bends inward at its edges (like the selection of a liquid-glass tab bar) */
.side-rim {
    position: absolute;
    inset: 0;
    border-radius: 30px;
    pointer-events: none;
}

.side-rim::before {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: inherit;
    border: 2px solid color-mix(in srgb, var(--accent, white) 55%, white);
    background: radial-gradient(var(--lw, 40px) var(--lh, 50px) at 50% var(--ly), color-mix(in srgb, var(--accent, white) 10%, transparent), transparent 80%);
    box-shadow: inset 0 0 12px 2px color-mix(in srgb, var(--accent, white) 55%, transparent);
    --spot: radial-gradient(var(--lw, 40px) var(--lh, 50px) at 50% var(--ly), #000 70%, transparent 100%);
    -webkit-mask: var(--spot);
    mask: var(--spot);
    opacity: var(--lu);
    pointer-events: none;
}

/* its edge, a layer apart from the frost so it stays under the lens's clear window (bent by it); the middle of the right
   side opens while the drop hangs there */
.side-rim::after {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: inherit;
    border: 1px solid color-mix(in srgb, white calc(var(--glass-edge, 0.12) * 220%), transparent);
    box-shadow: inset 0 1px 0 color-mix(in srgb, white calc(var(--glass-edge, 0.12) * 420%), transparent);
}

.dripping .side-rim::after {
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
    background: linear-gradient(155deg, color-mix(in srgb, white calc(16% - var(--up) * 13%), transparent), transparent 56%),
        color-mix(in srgb, var(--accent, white) calc(19% - var(--up) * 19%), transparent);
    -webkit-backdrop-filter: brightness(1.18) saturate(var(--glass-sat, 170%));
    backdrop-filter: brightness(1.18) saturate(var(--glass-sat, 170%));
    box-shadow:
        inset 0 0 0 1px color-mix(in srgb, white calc(22% + var(--up) * 22%), transparent),
        inset 1.5px 2px 2px -1px color-mix(in srgb, white calc(60% + var(--up) * 35%), transparent),
        inset -1.5px -2px 2px -1px color-mix(in srgb, var(--accent, white) 60%, transparent),
        inset 0 0 calc(4px + var(--up) * 6px) color-mix(in srgb, white calc(8% - var(--up) * 4%), transparent),
        0 calc(2px + var(--up) * 10px) calc(6px + var(--up) * 22px) rgba(0, 0, 0, calc(0.16 + var(--up) * 0.2));
    transition: none !important;
}

.lens.lifted {
    -webkit-backdrop-filter: brightness(1.04);
    backdrop-filter: var(--lg-lift, url(#liquid-lift)) brightness(1.04);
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
