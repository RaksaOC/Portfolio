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
            <feImage :href="LENS_MAP" x="0%" y="0%" width="100%" height="100%" preserveAspectRatio="none" result="map" />
            <feDisplacementMap in="SourceGraphic" in2="map" :scale="Math.round(scales[1] * 0.6)" xChannelSelector="R"
                yChannelSelector="G" />
        </filter>
        <!-- The selection of the side navbar while it is lifted off the pill (SideNav.vue): the same lens, stronger, with
             the colours pulling apart at its rim -->
        <filter id="liquid-lift" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB">
            <!-- in pixels, set from the lens as it grows (percentages don't follow a backdrop) -->
            <feImage id="lift-map" :href="LIFT_MAP" x="0" y="0" width="74" height="74" preserveAspectRatio="none" result="map" />
            <template v-for="(c, i) in ['1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0', '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0', '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0']" :key="i">
                <feDisplacementMap in="SourceGraphic" in2="map" :scale="Math.round(scales[1] * (0.5 + i * 0.03))" xChannelSelector="R"
                    yChannelSelector="G" :result="`d${i}`" />
                <feColorMatrix :in="`d${i}`" type="matrix" :values="c" :result="`c${i}`" />
            </template>
            <feBlend in="c0" in2="c1" mode="screen" result="rg" />
            <feBlend in="rg" in2="c2" mode="screen" />
        </filter>
    </svg>
</template>

<script setup>
import { computed } from 'vue';
import { gfxActive } from '../../core/gfx';

// Graphics settings: `strength` is the green channel's displacement, red / blue are pulled apart by
// `aberration` for the colour fringing.
// Displacement map of the lens: red pushes sideways, green up / down, mid-grey (128) leaves the pixel alone.
// Each channel eases from the rim (full push inwards) to nothing at `flat` of the way in.
const ramp = (flat, color) => {
    const stops = [];
    const add = (pos, v) => stops.push(`<stop offset="${pos.toFixed(3)}" stop-color="${color(Math.round(128 + 127 * v))}"/>`);
    for (let i = 0; i <= 5; i++) add((i / 5) * flat, (1 - i / 5) ** 2);
    for (let i = 5; i >= 0; i--) add(1 - (i / 5) * flat, -((1 - i / 5) ** 2));
    return stops.join('');
};
const LENS_MAP = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" '
    + `preserveAspectRatio="none" viewBox="0 0 200 200"><defs><linearGradient id="x">${ramp(0.3, (v) => `rgb(${v},0,0)`)}</linearGradient>`
    + `<linearGradient id="y" x2="0" y2="1">${ramp(0.45, (v) => `rgb(0,${v},0)`)}</linearGradient></defs>`
    + '<rect width="200" height="200" fill="url(#x)"/><rect width="200" height="200" fill="url(#y)" style="mix-blend-mode:screen"/></svg>')}`;

// A round lens: every pixel is pushed toward the middle, not at all in the centre and hard at the rim. Drawn once, pixel by
// pixel, since a gradient can't point in all directions.
const LIFT_MAP = (() => {
    const S = 96, c = document.createElement('canvas'), g = c.getContext('2d'), im = g.createImageData(S, S);
    c.width = c.height = S;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const u = (x + 0.5) / S * 2 - 1, v = (y + 0.5) / S * 2 - 1, r = Math.hypot(u, v) || 1, k = r < 0.52 ? 0 : Math.min(1, (r - 0.52) / 0.48) ** 2.4;
        im.data.set([128 - (u / r) * k * 127, 128 - (v / r) * k * 127, 0, 255], (y * S + x) * 4);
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
