<template>
    <!--
        On the loading screen (services/boot.ts), around the foot of the wireframe model (background/night.ts):
        1. a ring of every theme turns, slowing down, and stops with the random one at the front, which lights up
        2. the others fade and the ring is now the loader: that name, and under it the bar (#boot b, styles/boot.css)
        3. when all is ready the theme bursts out of the name with an entrance of its own (services/reveal.ts).
        Without the ring there is just the one name, from the start.
    -->
    <div class="theme-intro" :class="phase" aria-hidden="true">
        <div class="ti-stage">
            <div class="ti-ring" ref="ringRef">
                <template v-if="intro.reel"><i class="ti-hoop"></i><i class="ti-hoop in"></i></template>
                <div v-for="(l, i) in ring" :key="l.id" :ref="(el) => (itemEls[i] = el as HTMLElement)" class="ti-item" :class="{ won: phase === 'loading' && i === targetIdx }"
                    :style="{ '--a': `${i * STEP}deg`, '--acc': l.sw.dark[1] }">
                    <span class="ti-name" :style="{ fontFamily: nameFontCss(l, locale) }">{{ lookName(l, locale) }}</span>
                    <span class="ti-sw"><i v-for="(c, j) in l.sw.dark" :key="j" :style="{ background: c }"></i></span>
                </div>
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import { nextTick, onMounted, onBeforeUnmount, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { LOOKS, findLook, lookName } from '../../themes';
import { loadDisplayFonts, loadKhmerDisplayFonts, nameFontCss } from '../../themes/fonts';
import { intro, prefs } from '../../state/prefs';
import { load } from '../../services/boot';

const { t, locale } = useI18n();
const target = findLook(prefs.look);
const ring = intro.reel ? LOOKS : [target];
const STEP = 360 / ring.length; // degrees between two names
const TURNS = 2, SPIN = 2300; // whole turns before it stops, ms

const phase = ref('waiting'); // spinning, loading
const ringRef = ref<HTMLDivElement | null>(null);
const itemEls: HTMLElement[] = [];
const targetIdx = ring.indexOf(target);

// Each name on the ring (and the big one above, see Welcome.vue) is set in its theme's own heading font. Loaded as
// one Google Fonts request trimmed (`text=`) to just the letters needed, so it's a few KB; removed
// again when the page opens.
let fontLink: HTMLLinkElement | null = null;
function loadFonts() {
    fontLink = loadDisplayFonts(LOOKS.map((l) => l.name).join('') + t('name.last') + t('name.first'), 'reel-fonts');
    // Khmer: the name cycles through every theme's Khmer display face too. Loaded whole (no `text=`
    // subsetting, which can break Khmer shaping); only in Khmer and only for the ring.
    if (locale.value === 'km') loadKhmerDisplayFonts('km-reel-fonts');
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

// The ring at `turn` degrees: what is at the front is bright, the far side sinks into the dark. The theme passing the front
// gives its colours to the background and the model, and its font to the big name
let raf = 0;
function paint(turn: number) {
    ringRef.value?.style.setProperty('--turn', `${turn.toFixed(2)}deg`);
    itemEls.forEach((el, i) => {
        const f = Math.cos(((i * STEP + turn) * Math.PI) / 180); // 1 at the front, -1 at the back
        el?.style.setProperty('--f', (((f + 1) / 2) ** 2.2).toFixed(3));
    });
    const n = ring.length, at = ((Math.round(-turn / STEP) % n) + n) % n;
    if (intro.preview !== ring[at].id) intro.preview = ring[at].id;
}

function spin() {
    const end = -(targetIdx * STEP + TURNS * 360), from = end + TURNS * 360 + Math.random() * 180 - 90; // starts anywhere
    return new Promise<void>((ok) => {
        const t0 = performance.now();
        const tick = (now: number) => {
            const k = Math.min(1, Math.max(0, (now - t0) / SPIN)), q = 1 - (1 - k) ** 3.2;
            paint(from + (end - from) * q);
            if (k < 1) raf = requestAnimationFrame(tick);
            else ok();
        };
        paint(from);
        raf = requestAnimationFrame(tick);
    });
}

onMounted(async () => {
    if (intro.reel) {
        loadFonts();
        target.loadScene?.(); // fetch its scene while the ring turns
        await wait(450); // let the name slide in first
        phase.value = 'spinning';
        await nextTick();
        await spin();
    } else paint(0);
    phase.value = 'loading';
    load(() => {
        const r = itemEls[targetIdx]?.querySelector('.ti-name')!.getBoundingClientRect();
        return r && { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    });
});

onBeforeUnmount(() => {
    cancelAnimationFrame(raf);
    fontLink?.remove();
    document.getElementById('km-reel-fonts')?.remove();
});
</script>

<style scoped>
/* centred on the model, whose foot is a little under the middle of the window; behind the big name (--r, its radius, and
   --foot are on #boot: the bar sits by them too) */
.theme-intro {
    position: absolute;
    left: 50%;
    top: var(--foot);
    z-index: 1;
    width: 0;
    height: 0;
    color: #fff;
    pointer-events: none;
}

.ti-stage {
    position: absolute;
    perspective: 1500px;
    transform-style: preserve-3d;
    opacity: 0;
    scale: 0.6;
    transition: opacity 0.5s ease, scale 0.9s cubic-bezier(0.2, 1.3, 0.4, 1) !important;
}

:is(.spinning, .loading) .ti-stage {
    opacity: 1;
    scale: 1;
}

.ti-ring {
    --turn: 0deg;
    position: absolute;
    transform-style: preserve-3d;
    transform: translateZ(calc(var(--r) * -1)) rotateX(-13deg) rotateY(var(--turn));
    transition: none !important;
}

/* the ring itself: two hoops lying flat */
.ti-hoop {
    --s: calc(var(--r) * 2);
    position: absolute;
    left: calc(var(--s) / -2);
    top: calc(var(--s) / -2);
    width: var(--s);
    height: var(--s);
    border: 2px solid rgb(255 255 255 / 0.34);
    border-radius: 50%;
    transform: translateY(26px) rotateX(90deg);
    transition: opacity 0.5s ease !important;
}

.ti-hoop.in {
    --s: calc(var(--r) * 1.86);
    border: 1px dashed rgb(255 255 255 / 0.3);
}

/* --a: its place on the ring, --f: 1 at the front, 0 at the back (set per frame) */
.ti-item {
    --f: 0;
    position: absolute;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 7px;
    width: 220px;
    margin-left: -110px;
    top: -22px;
    white-space: nowrap;
    transform: rotateY(var(--a)) translateZ(var(--r));
    opacity: calc(0.2 + 0.8 * var(--f));
    transition: none !important;
}

.ti-name {
    font-size: 1.08rem;
    font-weight: 600;
    line-height: 1.2;
    /* single-weight display faces (Bebas Neue, Marcellus SC, ...) stay crisp instead of faux-bold */
    font-synthesis: none;
    transition: none !important;
}

.ti-sw {
    display: flex;
}

.ti-sw i {
    width: 11px;
    height: 11px;
    border-radius: 50%;
    border: 1px solid rgb(255 255 255 / 0.4);
    margin-left: -4px;
}

.ti-sw i:first-child {
    margin-left: 0;
}

/* it has stopped: the others and the hoops fade away, the winner lights up in its own colour */
.loading .ti-item:not(.won),
.loading .ti-hoop {
    opacity: 0;
    transition: opacity 0.5s ease !important;
}

.won .ti-sw {
    opacity: 0; /* the bar comes in here */
    transition: opacity 0.25s ease !important;
}

.ti-item.won .ti-name {
    color: var(--acc);
    text-shadow: 0 0 18px color-mix(in srgb, var(--acc) 65%, transparent);
    scale: 1.6;
    animation: win-pop 0.5s cubic-bezier(0.34, 1.7, 0.5, 1);
}

@keyframes win-pop {
    0% {
        scale: 1;
    }

    45% {
        scale: 1.9;
    }

    100% {
        scale: 1.6;
    }
}

@media screen and (max-width: 720px) {
    .ti-stage {
        perspective: 900px;
    }

    .ti-name {
        font-size: 0.8rem;
    }

    .ti-sw i {
        width: 8px;
        height: 8px;
    }
}
</style>
