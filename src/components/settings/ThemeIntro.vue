<template>
    <!--
        Reload intro behind the big name:
        1. a ring of every theme turns around the foot of the wireframe model (introEmblems.js), slowing down
        (meanwhile the page is a pitch-black night sky with stars, see Background.vue; the intro always runs
        dark so its text reads on black, the visitor's light / dark mode comes back with the reveal)
        2. it stops with the random theme at the front, which lights up   3. the theme bursts out of that name with an
           entrance of its own (core/reveal.js: a View Transition cut in by a shape that belongs to the theme)
        4. and arrives as its loading screen (core/boot.js), which gives scrolling back when it opens.
    -->
    <div v-if="phase !== 'gone'" class="theme-intro" :class="phase">
        <div class="ti-stage" aria-hidden="true">
            <div class="ti-ring" ref="ringRef">
                <i class="ti-hoop"></i><i class="ti-hoop in"></i>
                <div v-for="(l, i) in LOOKS" :key="l.id" :ref="(el) => (itemEls[i] = el)" class="ti-item" :class="{ won: landed && i === targetIdx }"
                    :style="{ '--a': `${i * STEP}deg`, '--acc': l.sw.dark[1] }">
                    <span class="ti-name" :style="{ fontFamily: reelFont(l) }">{{ lookName(l, locale) }}</span>
                    <span class="ti-sw"><i v-for="(c, j) in l.sw.dark" :key="j" :style="{ background: c }"></i></span>
                </div>
            </div>
        </div>
        <span class="ti-say" aria-live="polite">{{ landed ? lookName(LOOKS[targetIdx], locale) : '' }}</span>
    </div>
</template>

<script setup>
import { nextTick, onMounted, onBeforeUnmount, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { LOOKS, findLook, lookName } from '../../themes';
import { loadDisplayFonts, loadKhmerDisplayFonts, nameFontCss } from '../../themes/fonts';
import { intro, prefs, theme } from '../../core/prefs';
import { applyCursor } from '../../core/cursors';
import { lenis } from '../../core/lenis';
import { revealLook } from '../../core/reveal';
import { booted, showBoot } from '../../core/boot';

const { t, locale } = useI18n();
const STEP = 360 / LOOKS.length; // degrees between two names
const TURNS = 2, SPIN = 2300; // whole turns before it stops, ms

const phase = ref(intro.running ? 'waiting' : 'gone');
const landed = ref(false);
const ringRef = ref(null);
const itemEls = [];
const setMode = (m) => {
    const root = document.documentElement;
    if (root.getAttribute('data-theme') === m) return;
    root.setAttribute('data-theme', m);
    applyCursor();
};

const targetIdx = Math.max(0, LOOKS.findIndex((l) => l.id === intro.target));
// Each name on the ring (and the big one above, see Welcome.vue) is set in its theme's own heading font. Loaded as
// one Google Fonts request trimmed (`text=`) to just the letters needed, so it's a few KB; removed
// again when the intro ends.
const reelFont = (l) => nameFontCss(l, locale.value);
let reelFontLink = null;
function loadReelFonts() {
    const text = LOOKS.map((l) => l.name).join('') + t('name.last') + t('name.first');
    reelFontLink = loadDisplayFonts(text, 'reel-fonts');
    // Khmer: the name cycles through every theme's Khmer display face too. Loaded whole (no `text=`
    // subsetting, which can break Khmer shaping); only in Khmer and only for the intro.
    if (locale.value === 'km') loadKhmerDisplayFonts('km-reel-fonts');
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let cancelled = false;

const lock = () => {
    try { history.scrollRestoration = 'manual'; } catch { /* ignore */ }
    window.scrollTo(0, 0);
    lenis.scrollTo(0, { immediate: true });
    lenis.stop();
    document.documentElement.classList.add('intro-lock');
};
const unlock = () => {
    document.documentElement.classList.remove('intro-lock');
    lenis.start();
};

// The ring at `turn` degrees: what is at the front is bright, the far side sinks into the dark. The theme passing the front
// gives its colours to the background and the model, and its font to the big name
let raf = 0;
function paint(turn) {
    ringRef.value?.style.setProperty('--turn', `${turn.toFixed(2)}deg`);
    itemEls.forEach((el, i) => {
        const f = Math.cos(((i * STEP + turn) * Math.PI) / 180); // 1 at the front, -1 at the back
        el?.style.setProperty('--f', (((f + 1) / 2) ** 2.2).toFixed(3));
    });
    const n = LOOKS.length, at = ((Math.round(-turn / STEP) % n) + n) % n;
    if (intro.preview !== LOOKS[at].id) intro.preview = LOOKS[at].id;
}

function spin() {
    const end = -(targetIdx * STEP + TURNS * 360), from = end + TURNS * 360 + Math.random() * 180 - 90; // starts anywhere
    return new Promise((ok) => {
        const t0 = performance.now();
        const tick = (now) => {
            if (cancelled) return ok();
            const k = Math.min(1, Math.max(0, (now - t0) / SPIN)), q = 1 - (1 - k) ** 3.2;
            paint(from + (end - from) * q);
            if (k < 1) raf = requestAnimationFrame(tick);
            else ok();
        };
        paint(from);
        raf = requestAnimationFrame(tick);
    });
}

// The theme bursts out of the winning name with its own entrance (core/reveal.js)
async function enter(id) {
    const won = itemEls[targetIdx]?.querySelector('.ti-name').getBoundingClientRect();
    await revealLook(id, {
        x: won ? won.left + won.width / 2 : undefined,
        y: won ? won.top + won.height / 2 : undefined,
        before: () => setMode(theme.value),
        after: showBoot, // the theme arrives as its loading screen
    });
}

onMounted(async () => {
    if (!intro.running) return;
    loadReelFonts();
    findLook(intro.target).loadScene?.(); // fetch its scene while the reel spins
    lock();
    setMode('dark');
    await wait(450); // let the name slide in first
    if (cancelled) return;
    phase.value = 'spinning';
    await nextTick();
    await spin();
    if (cancelled) return;
    landed.value = true;
    await wait(420);
    await enter(findLook(intro.target).id);
    intro.running = false;
    phase.value = 'gone';
    reelFontLink?.remove();
    document.getElementById('km-reel-fonts')?.remove();
    await booted;
    unlock();
});

onBeforeUnmount(() => {
    cancelled = true;
    setMode(theme.value);
    cancelAnimationFrame(raf);
    unlock();
});
</script>

<style scoped>
/* centred on the model, whose foot is a little under the middle of the window; behind the big name */
.theme-intro {
    --r: min(37vw, 560px);
    position: absolute;
    left: 50%;
    top: calc(50% + 13vh);
    z-index: -1;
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

.spinning .ti-stage {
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

/* it has stopped: the others step back, the winner lights up in its own colour */
.ti-stage:has(.won) .ti-item:not(.won) {
    opacity: calc(0.28 * var(--f));
    transition: opacity 0.3s ease !important;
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

.ti-say {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
}

@media screen and (max-width: 720px) {
    .theme-intro {
        --r: 330px;
        top: calc(50% + 11vh);
    }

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
