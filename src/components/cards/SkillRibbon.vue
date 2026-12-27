<template>
    <!--
        Skills "ribbon" scroll style: one continuous loop of flexible glass sheet (WebGL, three.js) with every
        skill group printed on it. Scrolling (progress 0..1) turns the loop group by group; a slow wave and a
        twist travel along the sheet, gently at the front and more at the sides, and scrolling flexes it
        harder before it springs back. The groups are drawn into one texture, so they bend with the glass.
        Dragging left / right turns it (snapping to a group on release); a tap ripples the glass and
        bounces the band. On phones the loop stands upright and spins vertically with the scroll.
        Screen readers get the plain list below.
    -->
    <div class="ribbon-wrap" ref="wrapRef" @pointerdown="onDown" @pointermove="onMove" @pointerup="onUp"
        @pointercancel="onCancel">
        <!-- the cards' liquid glass (backdrop-filter, themes/shared/base.css) behind the sheet, clipped to its
             outline every frame, so the 3D background bends through the ribbon like through the cards -->
        <div class="ribbon-refract" ref="refractRef" aria-hidden="true"></div>
        <!-- light that follows the cursor (same as the cards), clipped to the sheet like the layer above -->
        <div class="ribbon-glow" ref="glowRef" aria-hidden="true"></div>
        <canvas ref="canvasRef" class="ribbon-canvas" aria-hidden="true"></canvas>
        <ul class="sr-only">
            <li v-for="g in groups" :key="g.key">
                {{ $t(`skills.groups.${g.key}`) }}: {{ g.items.map((s) => s.name).join(', ') }}
            </li>
        </ul>
    </div>
</template>

<script setup lang="ts">
import { warm } from '../../services/boot';
import { later } from '../../services/later';
const ribbonJob = Symbol('ribbon');
import { ref, watch, onMounted, onBeforeUnmount, type PropType } from 'vue';
import * as THREE from 'three';
import { useI18n } from 'vue-i18n';
import { onFrame } from '../../services/ticker';
import { drawAtlas } from '../../graphics/ribbon/atlas';
import { buildBand, outline, reach } from '../../graphics/ribbon/band';
import { fragmentShader, vertexShader } from '../../graphics/ribbon/shaders';
import { AMP_UPRIGHT, CAMERA_DIST, createShape, layout, metrics, MIN_R, refPanel, TILT_ACROSS, TILT_UPRIGHT } from '../../graphics/ribbon/shape';
import type { SkillGroup } from '../../models/project'

const props = defineProps({
    groups: { type: Array as PropType<SkillGroup[]>, required: true }, // skillGroups from src/data/skills.ts
    progress: { type: Number, required: true }, // 0..1 through the pinned section
});
const emit = defineEmits<{ seek: [fraction: number, immediate: boolean]; unsupported: [] }>();
const { t, locale } = useI18n();

const wrapRef = ref<HTMLDivElement | null>(null);
const canvasRef = ref<HTMLCanvasElement | null>(null);
const refractRef = ref<HTMLDivElement | null>(null);
const glowRef = ref<HTMLDivElement | null>(null);

const isPhone = typeof matchMedia === 'function' && matchMedia('(pointer: coarse) and (max-width: 900px)').matches;
const loop = createShape(props.groups.length);

const reduceMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------------------------------------------------------------------------------------------- */
/* Scene                                                                                            */
/* ---------------------------------------------------------------------------------------------- */

let renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, pivot: THREE.Group, group: THREE.Group, material: THREE.ShaderMaterial, texture: THREE.CanvasTexture, atlas: HTMLCanvasElement, bumpTexture: THREE.CanvasTexture, bumpAtlas: HTMLCanvasElement;
let meshes: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[] = []; // [far / inner side, near side]: same geometry, drawn in that order
let builtFor = '';
let stopFrames: (() => boolean) | null = null; // services/ticker.ts subscription while animating
let visible = false;
let io: IntersectionObserver, ro: ResizeObserver, mo: MutationObserver;
let flex = 0;
let lastRot: number | null = null;
let phase = 0;
let tapT = 9; // seconds since the last tap (large = no ripple)

const rotFor = (p: number) => -p * (loop.groups - 1) * loop.groupAngle;

const cssColor = (name: string, fallback: string) => {
    const v = getComputedStyle(wrapRef.value!).getPropertyValue(name).trim();
    try { return new THREE.Color(v || fallback); } catch { return new THREE.Color(fallback); }
};

function applyTheme() {
    if (!material) return;
    material.uniforms.uTint.value = cssColor('--accent', '#ffffff');
    material.uniforms.uLight.value = document.documentElement.getAttribute('data-theme') === 'light' ? 1 : 0;
}

let drawSeq = 0;
let cssW = 0;
let cssH = 0;
async function redrawAtlas() {
    if (!atlas || !wrapRef.value) return;
    const seq = ++drawSeq;
    const stale = () => seq !== drawSeq || !atlas;
    await document.fonts?.ready;
    if (stale()) return;
    const before = `${atlas.width}x${atlas.height}`;
    if (!(await drawAtlas({ canvas: atlas, bump: bumpAtlas, loop, groups: props.groups, title: (g) => t(`skills.groups.${g.key}`), el: wrapRef.value, stale }))) return;
    // three allocates a texture's storage once: a new size needs a fresh GPU texture
    if (`${atlas.width}x${atlas.height}` !== before) {
        texture.dispose();
        bumpTexture.dispose();
    }
    texture.needsUpdate = true;
    bumpTexture.needsUpdate = true;
    material.uniforms.uTexel.value.set(1 / atlas.width, 1 / atlas.height);
    requestRender();
}

function resize() {
    const el = wrapRef.value;
    if (!el || !renderer) return;
    const w = el.clientWidth;
    loop.upright = w < 700;
    loop.tilt = loop.upright ? TILT_UPRIGHT : TILT_ACROSS;
    loop.cols = loop.upright ? 5 : 3;
    // room the section has: the sticky panel (100svh, so it doesn't jump with a phone's toolbars) less its padding
    const sticky = el.closest('.pin-sticky');
    const availH = sticky
        ? sticky.clientHeight - (parseFloat(getComputedStyle(sticky).paddingTop) || 0) - 12
        : window.innerHeight - 100;
    const availW = w - 8;
    loop.cx = loop.cy = 0;
    let ext;
    if (loop.upright) {
        // the band nearly as wide as the screen, the loop just big enough for a panel's content, then
        // shrunk until the whole drum fits the screen both ways
        loop.h = Math.round(Math.min(440, w * 0.88));
        loop.r = (layout(loop, loop.h / refPanel(loop), loop.h).height * loop.groups) / (Math.PI * 2);
        for (let i = 0; i < 60; i++) {
            ext = reach(loop);
            const tall = ext.up + ext.down > availH && loop.r > MIN_R;
            const wide = ext.left + ext.right > availW && loop.h > 200;
            if (!tall && !wide) break;
            if (tall) loop.r = Math.max(MIN_R, loop.r * 0.96);
            if (wide) loop.h = Math.round(loop.h * 0.96);
        }
    } else {
        // across: desktop size, shrunk until band + flex fit the screen's height
        loop.r = 640;
        loop.h = metrics(loop, loop.r).height;
        ext = reach(loop);
        while (ext.up + ext.down > availH && loop.r > MIN_R) {
            loop.r = Math.max(MIN_R, loop.r * 0.95);
            loop.h = metrics(loop, loop.r).height;
            ext = reach(loop);
        }
    }
    loop.r = Math.round(loop.r);
    if (!loop.upright) loop.h = metrics(loop, loop.r).height;
    ext = reach(loop);
    const h = Math.ceil(ext.up + ext.down);
    loop.cy = ext.up;
    loop.cx = loop.upright ? (w + ext.left - ext.right) / 2 : w / 2; // upright: the drum's outline centred
    el.style.height = `${h}px`;
    el.classList.toggle('upright', loop.upright);
    cssW = w;
    cssH = h;
    renderer.setSize(w, h, false);
    // a symmetric frustum round the loop's axis, cropped to the canvas
    const fullW = 2 * Math.max(loop.cx, w - loop.cx);
    const fullH = 2 * Math.max(loop.cy, h - loop.cy);
    camera.aspect = fullW / fullH;
    camera.fov = (2 * Math.atan(fullH / 2 / CAMERA_DIST) * 180) / Math.PI;
    camera.setViewOffset(fullW, fullH, fullW / 2 - loop.cx, fullH / 2 - loop.cy, w, h);
    camera.updateProjectionMatrix();
    pivot.rotation.z = loop.upright ? -Math.PI / 2 : 0;
    material.uniforms.uAmp.value = loop.upright ? AMP_UPRIGHT : 1;
    // upright, the far side sits right behind the front panel instead of above it: keep it fainter
    material.uniforms.uBack.value = loop.upright ? 0.12 : 0.3;
    group.rotation.x = loop.tilt;
    group.position.z = -loop.r;
    material.uniforms.uR.value = loop.r;
    if (builtFor !== `${loop.r}x${loop.h}x${loop.cols}x${loop.upright}`) {
        builtFor = `${loop.r}x${loop.h}x${loop.cols}x${loop.upright}`;
        meshes[0].geometry.dispose();
        const geometry = buildBand(loop, isPhone);
        meshes.forEach((m) => { m.geometry = geometry; });
        redrawAtlas();
    }
    requestRender();
}

// drawn through services/ticker.ts: on the same frames as the 3D background, under the Graphics fps cap
function frame(step: number) {
    const dt = Math.min(0.05, step);
    if (!reduceMotion) phase += dt * 0.55;
    flex *= Math.pow(0.12, dt); // springs back in about a second
    if (flex < 0.02) flex = 0;
    tapT += dt;

    const u = material.uniforms;
    u.uRot.value = rotFor(props.progress);
    u.uPhase.value = phase;
    u.uFlex.value = flex;
    u.uTapT.value = tapT;
    renderer.render(scene, camera);
    if (cssW && (refractRef.value || glowRef.value)) {
        const clip = outline(loop, u.uRot.value, phase, flex);
        if (refractRef.value) refractRef.value.style.clipPath = clip;
        if (glowRef.value) glowRef.value.style.clipPath = clip;
    }

    // keep animating while on screen (the wave), otherwise only when something changes
    if (!(visible && (!reduceMotion || flex > 0 || tapT < 1.2))) { stopFrames?.(); stopFrames = null; }
}

function requestRender() {
    if (renderer) stopFrames ??= onFrame(frame);
}

watch(() => props.progress, (p) => {
    const r = rotFor(p);
    if (lastRot !== null) {
        const d = Math.abs(r - lastRot);
        if (d < loop.groupAngle * 3) flex = Math.min(14, flex + d * 30); // scroll flexes the sheet
    }
    lastRot = r;
    requestRender();
});

watch(locale, () => redrawAtlas());

// Tap bounce, like the glass cards (src/effects/glassTap.ts): the band squashes and stretches, and the
// sheet itself flexes and springs back
function bounce() {
    if (reduceMotion) return;
    flex = Math.min(16, flex + 11);
    requestRender();
    const a = 0.035;
    // squash across the band, stretch along it (upright: the band runs across the screen)
    const sq = (along: number, across: number) => (loop.upright ? `${across} ${along}` : `${along} ${across}`);
    wrapRef.value?.animate(
        [
            { scale: '1 1' },
            { scale: sq(1 + a, 1 - a * 1.4), offset: 0.22 },
            { scale: sq(1 - a * 0.6, 1 + a * 0.9), offset: 0.42 },
            { scale: sq(1 + a * 0.3, 1 - a * 0.3), offset: 0.62 },
            { scale: '1 1' },
        ],
        { duration: 750, easing: 'ease-out' },
    );
}

// Tap: find where the ray meets the (unbent) loop, ripple the glass from there and bounce
const raycaster = new THREE.Raycaster();
function onTap(e: PointerEvent) {
    if (!renderer || !meshes.length) return;
    const rect = canvasRef.value!.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
    const ray = raycaster.ray.clone().applyMatrix4(inv);
    // intersect with the cylinder x² + z² = R² (nearest hit in front)
    const { origin: o, direction: d } = ray;
    const a = d.x * d.x + d.z * d.z;
    const b = 2 * (o.x * d.x + o.z * d.z);
    const c = o.x * o.x + o.z * o.z - loop.r * loop.r;
    const disc = b * b - 4 * a * c;
    if (disc < 0) return;
    const tHit = (-b - Math.sqrt(disc)) / (2 * a);
    const p = o.clone().addScaledVector(d, tHit);
    if (Math.abs(p.y) > loop.h / 2 + 40) return; // tapped the empty space around the band
    const angle = Math.atan2(p.x, p.z) - rotFor(props.progress); // back to the band's own angle
    if (!reduceMotion) {
        material.uniforms.uTap.value.set(angle, Math.max(-loop.h / 2, Math.min(loop.h / 2, p.y)));
        tapT = 0;
    }
    bounce();
}

// The AI chat is pointing at the group at the front (services/chat/actions.ts): ripple the glass from its middle once, and light
// the sheet up in the theme's colour for a moment
let stopWarm: (() => boolean) | null = null;
let litTimer = 0;
function aiMark() {
    if (!material) return;
    const ripple = () => { if (!reduceMotion) { material.uniforms.uTap.value.set(-rotFor(props.progress), 0); tapT = 0; } bounce(); };
    ripple();
    wrapRef.value?.classList.add('ai-lit');
    clearTimeout(litTimer);
    litTimer = setTimeout(() => wrapRef.value?.classList.remove('ai-lit'), 3600);
}

// Drag left / right to turn the loop: the sheet follows the pointer at the front, then snaps to the
// nearest group. Turning means scrolling the pinned section, so the page scroll stays in sync.
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
let drag: { id: number; x: number; y: number; start: number; moved: boolean } | null = null;
function onDown(e: PointerEvent) {
    if (e.button !== 0) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, start: props.progress, moved: false };
}
function onMove(e: PointerEvent) {
    // cursor light position (relative to the ribbon, like the cards' --mouse-x / --mouse-y)
    const wrap = wrapRef.value;
    if (wrap) {
        const r = wrap.getBoundingClientRect();
        wrap.style.setProperty('--mouse-x', `${e.clientX - r.left}px`);
        wrap.style.setProperty('--mouse-y', `${e.clientY - r.top}px`);
    }
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    // upright, the page scroll already spins the drum: any movement is a scroll, not a tap or a drag
    if (loop.upright) {
        if (Math.abs(dx) > 6 || Math.abs(e.clientY - drag.y) > 6) drag = null;
        return;
    }
    if (!drag.moved) {
        if (Math.abs(dx) < 6) return;
        drag.moved = true;
        wrapRef.value!.setPointerCapture?.(e.pointerId);
        wrapRef.value!.classList.add('dragging');
    }
    // dx px at the front of the loop = dx / R radians; one group = GROUP_ANGLE
    emit('seek', clamp01(drag.start - dx / loop.r / loop.groupAngle / (loop.groups - 1)), true);
}
function endDrag(e: PointerEvent) {
    const d = drag;
    drag = null;
    wrapRef.value?.classList.remove('dragging');
    wrapRef.value?.releasePointerCapture?.(e.pointerId);
    return d;
}
function onUp(e: PointerEvent) {
    if (!drag || e.pointerId !== drag.id) return;
    const d = endDrag(e);
    if (d!.moved) emit('seek', Math.round(props.progress * (loop.groups - 1)) / (loop.groups - 1), false);
    else onTap(e);
}
function onCancel(e: PointerEvent) {
    if (!drag || e.pointerId !== drag.id) return;
    if (endDrag(e)!.moved) emit('seek', Math.round(props.progress * (loop.groups - 1)) / (loop.groups - 1), false);
}

onMounted(() => {
    window.addEventListener('ai:skills-mark', aiMark);
    const canvas = canvasRef.value!;
    try {
        renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: !isPhone, powerPreference: 'low-power' });
    } catch {
        emit('unsupported');
        return;
    }
    renderer.debug.checkShaderErrors = import.meta.env.DEV; // reading the logs back holds everything up
    // phones: lower resolution (their GPUs also run the 3D background)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isPhone ? 1.5 : 2));
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // colours pass through as drawn
    renderer.setClearColor(0x000000, 0);

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(30, 1, 10, 6000);
    camera.position.set(0, 0, CAMERA_DIST);
    // pivot: turns the whole loop in the screen plane (upright on phones); group: tilt + pushed back by R
    pivot = new THREE.Group();
    group = new THREE.Group();
    group.rotation.x = loop.tilt;
    pivot.add(group);
    scene.add(pivot);

    atlas = document.createElement('canvas');
    texture = new THREE.CanvasTexture(atlas);
    texture.colorSpace = THREE.NoColorSpace;
    texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    texture.wrapS = THREE.RepeatWrapping;
    bumpAtlas = document.createElement('canvas');
    bumpTexture = new THREE.CanvasTexture(bumpAtlas);
    bumpTexture.colorSpace = THREE.NoColorSpace;
    bumpTexture.wrapS = THREE.RepeatWrapping;

    material = new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        transparent: true,
        depthWrite: false,
        side: THREE.BackSide,
        uniforms: {
            uMap: { value: texture },
            uBump: { value: bumpTexture },
            uTexel: { value: new THREE.Vector2(1 / 4096, 1 / 512) },
            uTint: { value: new THREE.Color('#ffffff') },
            uLight: { value: 0 },
            uAmp: { value: 1 },
            uBack: { value: 0.3 },
            uRot: { value: rotFor(props.progress) },
            uPhase: { value: 0 },
            uFlex: { value: 0 },
            uTap: { value: new THREE.Vector2() },
            uTapT: { value: 9 },
            uR: { value: loop.r },
        },
    });
    // see-through object: draw the far / inner side first, then the near side over it
    const front = material.clone();
    front.side = THREE.FrontSide;
    front.uniforms = material.uniforms;

    const empty = new THREE.BufferGeometry();
    meshes = [material, front].map((m, i) => {
        const mesh = new THREE.Mesh(empty, m);
        mesh.frustumCulled = false; // positions only exist in the shader
        mesh.renderOrder = i;
        group.add(mesh);
        return mesh;
    });

    applyTheme();
    resize();

    io = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        wrapRef.value?.classList.toggle('offscreen', !visible); // pauses the float (it moves glass)
        if (visible) requestRender();
    });
    io.observe(wrapRef.value!);
    // drawn once behind the loading screen, so its programs and pictures are there before it scrolls in
    stopWarm = warm(async () => { applyTheme(); await redrawAtlas(); await renderer.compileAsync(scene, camera); frame(0.016); });
    ro = new ResizeObserver(() => resize());
    ro.observe(wrapRef.value!);
    window.addEventListener('resize', resize); // desktop sizes also follow the window's height
    // theme switch: new colours, font and (light mode) logo inversion
    mo = new MutationObserver(() => later(ribbonJob, () => { // in a task of its own (services/later.ts)
        applyTheme();
        redrawAtlas();
    }));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-look', 'data-theme'] });
});

onBeforeUnmount(() => {
    window.removeEventListener('ai:skills-mark', aiMark);
    clearTimeout(litTimer);
    stopFrames?.();
    stopWarm?.();
    io?.disconnect();
    ro?.disconnect();
    window.removeEventListener('resize', resize);
    mo?.disconnect();
    meshes[0]?.geometry?.dispose();
    meshes.forEach((m) => m.material.dispose());
    texture?.dispose();
    bumpTexture?.dispose();
    renderer?.dispose();
});
</script>

<style scoped>
.ribbon-wrap {
    /* full viewport width (wider than the page's 1000px content column), so the flexing sheet never
       gets clipped; html's overflow-x: clip keeps it from adding a sideways scroll */
    --w: 100vw; /* .content and #app let it out of the column in ribbon mode: global.css */
    position: relative;
    left: 50%;
    width: var(--w);
    margin-left: calc(var(--w) / -2);
    cursor: var(--cursor-grab, grab);
    touch-action: pan-y; /* sideways drags turn the ribbon, vertical swipes still scroll the page */
    user-select: none;
    -webkit-user-select: none;
    /* the whole band floats a little */
    animation: ribbon-float 7s ease-in-out infinite;
}

.ribbon-wrap.offscreen {
    animation-play-state: paused;
}

@keyframes ribbon-float {
    0%, 100% { translate: 0 -6px; }
    50% { translate: 0 6px; }
}

/* same glass as the cards (themes/shared/base.css): --lg-url is the liquid-glass distortion when
   refraction is on (Graphics settings), a no-op otherwise; Safari / Firefox get the blur only */
.ribbon-refract {
    position: absolute;
    inset: 0;
    pointer-events: none;
    clip-path: polygon(0 0, 0 0, 0 0);
    -webkit-backdrop-filter: blur(var(--glass-blur, 2px)) saturate(var(--glass-sat, 170%));
    backdrop-filter: var(--lg-url, url(#liquid-glass)) blur(var(--glass-blur, 2px)) saturate(var(--glass-sat, 170%)) brightness(1.06);
}

/* cursor light, as on the experience / project cards; behind the canvas so it glows through the glass */
.ribbon-glow {
    position: absolute;
    inset: 0;
    pointer-events: none;
    clip-path: polygon(0 0, 0 0, 0 0);
    background: radial-gradient(600px circle at var(--mouse-x, 50%) var(--mouse-y, 50%), rgba(255, 255, 255, 0.1), transparent 40%);
    opacity: 0;
    transition: opacity 0.5s ease;
}

@media (hover: hover) {
    .ribbon-wrap:hover .ribbon-glow {
        opacity: 1;
    }
}

.ribbon-wrap.ai-lit .ribbon-glow {
    opacity: 1;
    background: radial-gradient(620px circle at 50% 50%, color-mix(in srgb, var(--accent, white) 34%, transparent), transparent 60%);
    transition: opacity 0.4s ease;
}

.ribbon-wrap.upright {
    cursor: var(--cursor-pointer, pointer); /* spins with the page scroll; tap only */
}

.ribbon-wrap.dragging {
    cursor: var(--cursor-grabbing, grabbing);
}

.ribbon-canvas {
    position: relative;
    display: block;
    width: 100%;
    height: 100%;
}

.sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
}

@media (prefers-reduced-motion: reduce) {
    .ribbon-wrap {
        animation: none;
    }
}
</style>
