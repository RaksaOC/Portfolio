<template>
    <div class="section-icon" ref="wrapRef" data-aos="zoom-in-up" data-aos-delay="200">
        <canvas ref="canvasRef" class="icon-canvas" :aria-label="title || icon" role="img"></canvas>
        <h2 v-if="title" class="section-label">{{ title }}</h2>
    </div>
</template>

<script setup lang="ts">
// Section header: a small three.js "icon" (extruded shape, accent-coloured edges + translucent fill)
// that floats, follows the pointer and can be spun by dragging. Re-colours itself when the theme /
// look changes and only renders while on screen.
import { warm } from '../../services/boot';
import { onMounted, onBeforeUnmount, ref, type PropType } from 'vue';
import * as THREE from 'three';
import { onFrame } from '../../services/ticker';
import { later } from '../../services/later';
import { prefs, theme } from '../../state/prefs';
import { findLook } from '../../themes';
import { ICONS, makeParts, type IconMaterials, type SectionIconName } from '../../graphics/icons/sectionIcons';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { flavorOf, makeWeather, type FlavorColors, type IconStyle, type SceneryKit, type Weather } from '../../graphics/frames/sectionFlavors';

import type { SceneNode, Vec3 } from '../../models'
const props = defineProps({
    icon: { type: String, required: true }, // about | skills | projects | experience | contact
    title: { type: String, default: '' },
    image: { type: [String, Array] as PropType<string | string[]>, default: '' }, // about: photo(s) on the card; several take turns
});

const wrapRef = ref<HTMLDivElement | null>(null);
const canvasRef = ref<HTMLCanvasElement | null>(null);
let cleanup = () => { };

onMounted(() => {
    const wrap = wrapRef.value;
    const canvas = canvasRef.value;
    const build = ICONS[props.icon as SectionIconName];
    if (!wrap || !canvas || !build) return;

    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    renderer.debug.checkShaderErrors = import.meta.env.DEV; // reading the logs back holds everything up
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
    camera.position.set(0, 0, 11);

    // light from above, a key from the right and a rim from behind, so faces and bevels read apart
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8a96, 1.15));
    const key = new THREE.DirectionalLight(0xffffff, 1.7);
    key.position.set(3, 4, 6);
    const rim = new THREE.DirectionalLight(0xffffff, 1.1);
    rim.position.set(-4, 3, -5);
    scene.add(key, rim);

    const mats: IconMaterials = {
        fill: new THREE.MeshStandardMaterial({
            transparent: true, opacity: 0.22, metalness: 0.2, roughness: 0.35, depthWrite: false, side: THREE.DoubleSide,
        }),
        edge: new THREE.LineBasicMaterial({ transparent: true, opacity: 0.95 }),
        dash: new THREE.LineDashedMaterial({ dashSize: 0.18, gapSize: 0.14, transparent: true, opacity: 0.7 }),
        solid: new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),
        photo: new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, side: THREE.DoubleSide }),
        back: new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.5, metalness: 0.3, roughness: 0.4, side: THREE.DoubleSide }),
        // for the portrait's frame: the accent and the theme's second colour, as metal, clay and light
        metal: new THREE.MeshStandardMaterial({ metalness: 0.35, roughness: 0.34 }),
        metal2: new THREE.MeshStandardMaterial({ metalness: 0.35, roughness: 0.34 }),
        matte: new THREE.MeshStandardMaterial({ metalness: 0, roughness: 0.85 }),
        matte2: new THREE.MeshStandardMaterial({ metalness: 0, roughness: 0.85 }),
        dark: new THREE.MeshStandardMaterial({ metalness: 0.3, roughness: 0.45 }),
        alt: new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),
        dust: new THREE.PointsMaterial({ size: 0.05, transparent: true, opacity: 0.85, depthWrite: false }),
        night: true,
    };
    // the portrait's frame is often metal: give it a room to reflect
    if (props.icon === 'about') {
        const gen = new THREE.PMREMGenerator(renderer);
        scene.environment = gen.fromScene(new RoomEnvironment(), 0.04).texture;
        scene.environmentIntensity = 0.75;
        gen.dispose();
        for (const m of [mats.metal, mats.metal2]) { m.metalness = 0.82; m.roughness = 0.27; }
        mats.back.envMapIntensity = mats.fill.envMapIntensity = 0.2;
    }
    const part = makeParts(mats);
    const icon = build(part, mats, props.image);
    const pivot = new THREE.Group();
    pivot.add(icon.group);
    scene.add(pivot);

    // Sparkles around the icon
    const N = 70;
    const pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
        const r = 2.6 + Math.random() * 1.6, a = Math.random() * Math.PI * 2;
        pos.set([Math.cos(a) * r, (Math.random() - 0.5) * 3.6, Math.sin(a) * r * 0.6 - 0.5], i * 3);
    }
    const sparkGeom = new THREE.BufferGeometry();
    sparkGeom.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const sparkMat = new THREE.PointsMaterial({ size: 0.05, transparent: true, opacity: 0.7, depthWrite: false });
    const sparks = new THREE.Points(sparkGeom, sparkMat);
    scene.add(sparks);

    // The theme's flavour (sectionFlavors.ts): what the icon is made of, the weather round it, scenery behind it.
    // Rebuilt when the theme or light / dark changes. The portrait (about) keeps its own frames instead.
    const flavored = props.icon !== 'about';
    let flavorKey = '', weather: Weather | null = null, scenery: THREE.Group | null = null, sceneryUpdate: ((t: number) => void) | null = null, envMade = false;
    const BASE = { fillSide: mats.fill.side };
    let flavor: ReturnType<typeof flavorOf> | null = null;
    const styleFlavor = (c: FlavorColors) => { // the materials (paint() resets them on every change, so this runs each time)
        const f = flavor;
        const st: IconStyle = f!.style(mats, c), fl = st.fill, base = fl.tint ? c.accent.clone().lerp(fl.tint[0], fl.tint[1]) : c.accent.clone();
        if (!envMade && (fl.metalness > 0.5 || fl.roughness < 0.3)) {
            const gen = new THREE.PMREMGenerator(renderer);
            scene.environment = gen.fromScene(new RoomEnvironment(), 0.04).texture;
            scene.environmentIntensity = 0.6;
            gen.dispose();
            envMade = true;
        }
        Object.assign(mats.fill, { opacity: fl.opacity, transparent: fl.opacity < 1, depthWrite: !!fl.solid, metalness: fl.metalness, roughness: fl.roughness, flatShading: !!fl.flat, side: BASE.fillSide });
        mats.fill.color.copy(base);
        mats.fill.emissive.copy(base).multiplyScalar(fl.emissive);
        mats.fill.envMapIntensity = fl.metalness > 0.5 ? 1 : 0.3;
        mats.fill.needsUpdate = true;
        mats.edge.visible = st.edge > 0;
        mats.edge.opacity = st.edge;
        mats.edge.color.copy(st.edgeColor || c.accent);
        mats.edge.blending = st.glow && c.night ? THREE.AdditiveBlending : THREE.NormalBlending;
        mats.edge.needsUpdate = true;
    };
    const applyFlavor = (id: string, c: FlavorColors) => {
        const f = (flavor = flavorOf(id));
        weather?.dispose(); weather && scene.remove(weather.obj); weather = null;
        if (scenery) { pivot.remove(scenery); scenery.traverse((o: SceneNode) => { o.geometry?.dispose(); if (o.material && !Object.values(mats).includes(o.material)) (o.material as THREE.Material).dispose(); }); scenery = null; sceneryUpdate = null; }
        sparks.visible = false;
        weather = makeWeather(f.weather, c);
        scene.add(weather.obj);
        if (f.scenery) {
            const group = new THREE.Group();
            const own = <T extends THREE.Object3D>(m: T) => { group.add(m); return m; };
            const col = (w: string) => (w === 'second' ? c.second : w === 'light' ? c.light : c.accent);
            const lineMat = () => new THREE.LineBasicMaterial({ color: c.accent, transparent: true, opacity: 0.6, depthWrite: false });
            const k: SceneryKit = {
                group, c, mats: mats as unknown as Record<string, THREE.Material>,
                part: (g) => own(part(g, 25)),
                solid: (g, w = 'accent', op = 1) => own(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: col(w), transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide }))),
                line: (pts, closed) => own(new (closed ? THREE.LineLoop : THREE.Line)(new THREE.BufferGeometry().setFromPoints(pts.map((p) => new THREE.Vector3(...(p as Vec3)))), lineMat())),
                segments: (pts) => own(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts.map((p) => new THREE.Vector3(...(p as Vec3)))), lineMat())),
            };
            sceneryUpdate = f.scenery(k) || null;
            scenery = group;
            pivot.add(group);
        }
    };

    // Colours from the active theme / look
    const css = (name: string, fallback: string) => {
        const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
        try { return new THREE.Color().setStyle(v || fallback); } catch { return new THREE.Color(fallback); }
    };
    const paint = () => {
        const accent = css('--accent', '#ffffff');
        const light = css('--light', '#ffffff');
        const dark = css('--dark', '#000000');
        mats.fill.color.copy(accent);
        mats.fill.emissive = accent.clone().multiplyScalar(0.25);
        mats.edge.color.copy(accent);
        mats.dash.color.copy(accent);
        mats.solid.color.copy(accent);
        mats.back.color.copy(dark).lerp(accent, 0.25);
        sparkMat.color.copy(light).lerp(accent, 0.6);
        mats.photoPaint?.({ accent, light, dark });
        if (flavored) {
            const look = findLook(prefs.look);
            const second = new THREE.Color(look.sw[theme.value]?.[2] || '#ffffff');
            if (theme.value === 'light') second.lerp(accent, 0.42);
            const key = `${look.id || 'monochrome'}|${theme.value}`;
            const c = { accent, light, dark, second, night: theme.value !== 'light' };
            if (key !== flavorKey) { flavorKey = key; applyFlavor(look.id || 'monochrome', c); }
            styleFlavor(c);
        }
        if (mats.frameFor) {
            const look = findLook(prefs.look);
            const second = new THREE.Color(look.sw[theme.value]?.[2] || '#ffffff');
            if (theme.value === 'light') second.lerp(accent, 0.42); // its second colour is nearly black: soften it
            for (const m of ['metal', 'matte'] as const) { mats[m].color.copy(accent); mats[m].emissive.copy(accent).multiplyScalar(0.12); }
            for (const m of ['metal2', 'matte2', 'alt'] as const) mats[m].color.copy(second);
            mats.dark.color.copy(dark).lerp(accent, 0.14);
            mats.night = theme.value !== 'light';
            const want = `${look.id}|${theme.value}`;
            if (want !== framed) { framed = want; mats.frameFor(look.id || 'monochrome'); }
        }
        dirty = true;
    };
    let dirty = true, framed = '';
    paint();
    const job = Symbol('icon'); // each icon repaints in a task of its own (services/later.ts), not all in one frame
    const themeObs = new MutationObserver(() => later(job, paint));
    themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-look', 'style'] });

    // Size to the element
    const resize = () => {
        const w = wrap.clientWidth, h = canvas.clientHeight;
        if (!w || !h) return;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        // keep the icon the same apparent size on narrow screens
        camera.position.z = w / h < 1.2 ? 11 * (1.2 / (w / h)) ** 0.6 : 11;
        camera.updateProjectionMatrix();
        dirty = true;
    };
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    resize();

    // Pointer tilt + drag to spin (with inertia)
    const tilt = { x: 0, y: 0, tx: 0, ty: 0 };
    let spin = 0, spinVel = 0, dragging = false, lastX = 0;
    const onMove = (e: MouseEvent) => {
        const r = canvas.getBoundingClientRect();
        tilt.tx = ((e.clientY - r.top) / r.height - 0.5) * 0.5;
        tilt.ty = ((e.clientX - r.left) / r.width - 0.5) * 0.7;
        if (dragging) {
            spinVel = (e.clientX - lastX) * 0.01;
            spin += spinVel;
            lastX = e.clientX;
        }
    };
    const onDown = (e: PointerEvent) => { dragging = true; lastX = e.clientX; canvas.setPointerCapture?.(e.pointerId); };
    const onUp = () => { dragging = false; };
    const onLeave = () => { if (!dragging) { tilt.tx = 0; tilt.ty = 0; } };
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    canvas.addEventListener('pointerleave', onLeave);

    // Only animate while visible
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // (services/ticker.ts: drawn on the same frames as the 3D background, under the Graphics fps cap)
    let stopFrames: (() => boolean) | null = null, t = 0;
    const loop = (step: number) => {
        const dt = Math.min(0.05, step);
        t += reduce ? dt * 0.25 : dt;
        tilt.x += (tilt.tx - tilt.x) * 0.08;
        tilt.y += (tilt.ty - tilt.y) * 0.08;
        if (!dragging) { spin += spinVel; spinVel *= 0.94; spin *= 0.97; }
        pivot.rotation.set(tilt.x + Math.sin(t * 0.7) * 0.06, tilt.y + spin + Math.sin(t * 0.5) * 0.18, 0);
        pivot.position.y = Math.sin(t * 1.1) * 0.12;
        sparks.rotation.y = t * 0.08;
        icon.update(t);
        weather?.update(t);
        sceneryUpdate?.(t);
        renderer.render(scene, camera);
        dirty = false;
    };
    const io = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting) stopFrames ??= onFrame(loop);
        else { stopFrames?.(); stopFrames = null; }
    }, { rootMargin: '100px' });
    io.observe(wrap);
    // drawn once behind the loading screen, so its programs are there before it scrolls in
    const stopWarm = warm(async () => { resize(); paint(); await renderer.compileAsync(scene, camera); loop(0.016); });

    cleanup = () => {
        stopWarm();
        stopFrames?.();
        io.disconnect();
        ro.disconnect();
        themeObs.disconnect();
        canvas.removeEventListener('pointermove', onMove);
        canvas.removeEventListener('pointerdown', onDown);
        canvas.removeEventListener('pointerup', onUp);
        canvas.removeEventListener('pointercancel', onUp);
        canvas.removeEventListener('pointerleave', onLeave);
        scene.traverse((o: SceneNode) => { o.geometry?.dispose(); });
        scene.environment?.dispose();
        Object.values(mats).forEach((m) => { if (!(m instanceof THREE.Material)) return; (m as THREE.MeshBasicMaterial).map?.dispose(); m.dispose(); });
        sparkMat.dispose();
        weather?.dispose();
        renderer.dispose();
    };
});

onBeforeUnmount(() => cleanup());
</script>

<style scoped>
.section-icon {
    width: min(1100px, 100%);
    display: flex;
    flex-direction: column;
    align-items: center;
    margin: 80px auto 30px;
}

.icon-canvas {
    display: block;
    width: 100%;
    height: clamp(220px, 34vh, 360px);
    cursor: var(--cursor-grab, grab);
    touch-action: pan-y;
}

.icon-canvas:active {
    cursor: var(--cursor-grabbing, grabbing);
}

.section-label {
    margin: 4px 0 0;
    font-family: var(--poppins);
    font-size: var(--XL);
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--light);
    text-shadow: var(--glow, none);
}

:root[data-look] .section-label {
    color: var(--accent);
}

@media screen and (max-width: 638px) {
    .section-icon {
        margin-top: 50px;
    }

    .section-label {
        font-size: var(--L);
    }
}
</style>
