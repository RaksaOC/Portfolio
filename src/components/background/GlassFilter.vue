<template>
    <!--
        SVG filter used by `backdrop-filter: url(#liquid-glass)` (settings overlay, and UI panels in dev builds).
        Turbulence-based displacement bends whatever is behind the element (Chromium browsers; others fall
        back to the plain blur). Red / green / blue are displaced by slightly different amounts for a touch
        of chromatic aberration.
    -->
    <svg class="glass-filter" aria-hidden="true" focusable="false" width="0" height="0">
        <filter id="liquid-glass" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">
            <feTurbulence type="fractalNoise" baseFrequency="0.008 0.012" numOctaves="2" seed="11" result="noise" />
            <feGaussianBlur in="noise" stdDeviation="2" result="map" />
            <feDisplacementMap in="SourceGraphic" in2="map" :scale="scales[0]" xChannelSelector="R" yChannelSelector="G"
                result="dispR" />
            <feColorMatrix in="dispR" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="r" />
            <feDisplacementMap in="SourceGraphic" in2="map" :scale="scales[1]" xChannelSelector="R" yChannelSelector="G"
                result="dispG" />
            <feColorMatrix in="dispG" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="g" />
            <feDisplacementMap in="SourceGraphic" in2="map" :scale="scales[2]" xChannelSelector="R" yChannelSelector="G"
                result="dispB" />
            <feColorMatrix in="dispB" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="b" />
            <feBlend in="r" in2="g" mode="screen" result="rg" />
            <feBlend in="rg" in2="b" mode="screen" result="glass" />
            <!-- Near the viewport edge the displacement samples pixels that don't exist (transparent), which showed
                 up as a dark wavy band. Lay the bent image over the untouched backdrop so those gaps fill in. -->
            <feMerge>
                <feMergeNode in="SourceGraphic" />
                <feMergeNode in="glass" />
            </feMerge>
        </filter>
        <!-- Small glass (buttons, tags, tiles): a lens that is clear in the middle and bends what's behind it
             towards the rim. The map stretches to each element's own size, so one filter fits them all. -->
        <filter id="liquid-lens" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB">
            <feImage :href="lensMap" x="0%" y="0%" width="100%" height="100%" preserveAspectRatio="none" result="map" />
            <feDisplacementMap in="SourceGraphic" in2="map" :scale="Math.round(scales[1] * (0.6 + thick * 0.6))" xChannelSelector="R"
                yChannelSelector="G" />
        </filter>
        <!-- The selection of the side navbar while it is lifted off the pill (SideNav.vue): the same lens, stronger, with
             the colours pulling apart at its rim -->
        <filter id="liquid-lift" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB">
            <!-- in pixels, set from the lens as it grows (percentages don't follow a backdrop) -->
            <feImage id="lift-map" :href="LIFT_MAP" x="0" y="0" width="72" height="90" preserveAspectRatio="none" result="map" />
            <template v-for="(c, i) in ['1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0', '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0', '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0']" :key="i">
                <feDisplacementMap in="SourceGraphic" in2="map" :scale="Math.round(scales[1] * (0.2 + i * 0.01))" xChannelSelector="R"
                    yChannelSelector="G" :result="`d${i}`" />
                <feColorMatrix :in="`d${i}`" type="matrix" :values="c" :result="`c${i}`" />
            </template>
            <feBlend in="c0" in2="c1" mode="screen" result="rg" />
            <feBlend in="rg" in2="c2" mode="screen" />
        </filter>
    </svg>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { gfxActive } from '../../state/gfx';

// Graphics settings: `strength` is the green channel's displacement, red / blue are pulled apart by
// `aberration` for the colour fringing.
// Displacement map of the lens: red pushes sideways, green up / down, mid-grey (128) leaves the pixel alone.
// Each channel eases from the rim (full push inwards) to nothing at `flat` of the way in.
const ramp = (flat: number, color: (v: number) => string) => {
    const stops: string[] = [];
    const add = (pos: number, v: number) => stops.push(`<stop offset="${pos.toFixed(3)}" stop-color="${color(Math.round(128 + 127 * v))}"/>`);
    for (let i = 0; i <= 5; i++) add((i / 5) * flat, (1 - i / 5) ** 2);
    for (let i = 5; i >= 0; i--) add(1 - (i / 5) * flat, -((1 - i / 5) ** 2));
    return stops.join('');
};
// a thicker slab (Settings → Glass thickness) bends a wider band at its rim, and harder
const lensMapFor = (fx: number, fy: number) => `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" '
    + `preserveAspectRatio="none" viewBox="0 0 200 200"><defs><linearGradient id="x">${ramp(fx, (v: number) => `rgb(${v},0,0)`)}</linearGradient>`
    + `<linearGradient id="y" x2="0" y2="1">${ramp(fy, (v: number) => `rgb(0,${v},0)`)}</linearGradient></defs>`
    + '<rect width="200" height="200" fill="url(#x)"/><rect width="200" height="200" fill="url(#y)" style="mix-blend-mode:screen"/></svg>')}`;
const thick = computed(() => gfxActive.value.thickness || 0);
const lensMap = computed(() => lensMapFor(0.3 + thick.value * 0.15, 0.45 + thick.value * 0.05));

// A capsule lens (taller than wide, like the side navbar's selection): every pixel is pushed in, square to the nearest
// stretch of the rim: not at all along the middle, hard at the edge. Drawn once, pixel by pixel, since a gradient can't
// point in all directions. The filter stretches it to the lens's size.
const LIFT_MAP = (() => {
    const W = 80, H = 100, R = W / 2, c = document.createElement('canvas'), g = c.getContext('2d')!, im = g.createImageData(W, H);
    c.width = W; c.height = H;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const px = x + 0.5, py = y + 0.5, qy = Math.min(H - R, Math.max(R, py)); // nearest point on the capsule's spine
        const dx = (px - R) / R, dy = (py - qy) / R, r = Math.hypot(dx, dy) || 1;
        const k = r < 0.7 ? 0 : Math.min(1, (r - 0.7) / 0.3) ** 2; // a band at the rim: the pill's edge (under the outer quarter) still shows, bent in
        im.data.set([128 - (dx / r) * k * 127, 128 - (dy / r) * k * 127, 0, 255], (y * W + x) * 4);
    }
    g.putImageData(im, 0, 0);
    return c.toDataURL();
})();

const scales = computed(() => {
    const { strength, aberration } = gfxActive.value;
    const spread = aberration * 10;
    return [strength - spread, strength, strength + spread].map((v) => Math.max(0, Math.round(v)));
});
</script>

<style scoped>
.glass-filter {
    position: absolute;
    width: 0;
    height: 0;
    overflow: hidden;
    pointer-events: none;
}
</style>
