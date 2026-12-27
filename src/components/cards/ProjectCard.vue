<template>
    <!-- The whole card opens the project in the full-screen viewer: cover + details,
         then the screenshots. No expand-in-place. -->
    <div class="project-card" ref="cardRef" :data-ai="`project:${descKeys[project.number]}`" data-aos="zoom-in-down" role="button" tabindex="0"
        :aria-label="project.title" @click="openTile" @keydown.enter.self="openTile"
        @keydown.space.self.prevent="openTile">
        <i class="glass-bg" aria-hidden="true"></i>
        <div v-if="cover" class="grid-cover">
            <img ref="coverRef" :src="cover" alt="" loading="lazy" decoding="async" class="grid-cover-img">
            <span class="grid-num">{{ displayNumber ?? project.number }}</span>
        </div>
        <div class="top">
            <div class="text-wrapper">
                <div class="desc">
                    <p class="title">{{ project.title }}</p>
                    <div class="tech-stack">
                        <div class="stack-item" v-for="item in project.techStack" :key="item">
                            <p>{{ item }}</p>
                        </div>
                    </div>
                </div>
            </div>
            <p class="year">{{ project.year }}</p>
        </div>
    </div>
</template>

<script setup lang="ts">
import { later } from '../../services/later';
import { computed, onMounted, onBeforeUnmount, ref, type PropType } from 'vue';
import { openProject } from '../../state/lightbox';
import { descKeys } from '../../data/projects';
import type { Project } from '../../models/project'

const props = defineProps({
    project: { type: Object as PropType<Project>, required: true },
    displayNumber: Number,
});
const cover = computed(() => props.project.mainImage || (Array.isArray(props.project.image) ? props.project.image[0] : null));
const cardRef = ref<HTMLDivElement | null>(null);
const coverRef = ref<HTMLImageElement | null>(null);

// the viewer pours out of the cover (or the card, if a project has none)
const openTile = () => openProject(props.project, coverRef.value || cardRef.value);

// The thumbnails take the card's look (src/themes): the same corners, made concentric (the card's radius
// less its padding, so the gap between the two curves stays even), and the same border colour / weight.
// Read from the computed style, so every theme (and glass on / off) is matched without per-theme rules.
const syncShape = () => {
    const card = cardRef.value;
    if (!card) return;
    const cs = getComputedStyle(card);
    const pad = parseFloat(cs.paddingTop) || 0;
    const corner = (v: string) => {
        const r = parseFloat(v) || 0;
        return `${Math.round(Math.max(r - pad, r * 0.45))}px`;
    };
    card.style.setProperty('--thumb-r',
        [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius].map(corner).join(' '));
    // the side border: some themes put a heavier accent rule on top / bottom only
    card.style.setProperty('--thumb-bw', `${Math.min(3, parseFloat(cs.borderRightWidth) || 0)}px`);
    card.style.setProperty('--thumb-bc', cs.borderRightColor);
};
let themeObserver: MutationObserver | null = null;
onBeforeUnmount(() => themeObserver?.disconnect());

onMounted(() => {
    syncShape();
    const job = Symbol('card');
    themeObserver = new MutationObserver(() => later(job, syncShape));
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-look', 'data-theme', 'data-glass'] });

    const card = cardRef.value;
    if (!card) return;

    // the light that follows the pointer (::before)
    card.addEventListener('mousemove', (e) => {
        const rect = card.getBoundingClientRect();
        card.style.setProperty('--mouse-x', `${e.clientX - rect.left}px`);
        card.style.setProperty('--mouse-y', `${e.clientY - rect.top}px`);
    });
});
</script>

<style scoped>
.project-card {
    position: relative;
    display: flex;
    flex-direction: column;
    justify-content: flex-start;
    align-items: stretch;
    gap: 14px;
    width: 100%;
    height: 100%;
    padding: 14px;
    border-radius: 0px;
    background: rgba(255, 255, 255, 0.1);
    backdrop-filter: blur(5px);
    -webkit-backdrop-filter: blur(5px);
    border: 1px solid rgba(255, 255, 255, 0.2);
    box-shadow: 0 4px 10px rgba(0, 0, 0, 0.2);
    font-family: var(--poppins);
    color: var(--light);
    transition: max-width 0.3s ease;
    cursor: var(--cursor-pointer, pointer);
}

.project-card:focus-visible {
    outline: 2px solid var(--accent, white);
    outline-offset: 3px;
}

/* the light that follows the pointer */
.project-card::before {
    background: radial-gradient(800px circle at var(--mouse-x) var(--mouse-y),
            rgba(255, 255, 255, 0.1),
            transparent 40%);
    content: "";
    height: 100%;
    width: 100%;
    border-radius: inherit;
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    z-index: -1;
    opacity: 0;
    transition: opacity 500ms;
}

.project-card:hover::before {
    opacity: 1;
    cursor: var(--cursor-crosshair, crosshair);
}

.grid-cover {
    position: relative;
    width: 100%;
    aspect-ratio: 16 / 10;
    overflow: hidden;
    /* the card's shape + border (--thumb-*, set by syncShape) */
    border-radius: var(--thumb-r, 12px);
    border: var(--thumb-bw, 1px) solid var(--thumb-bc, rgba(255, 255, 255, 0.2));
    flex: none;
}

.grid-cover-img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: top;
    cursor: var(--cursor-zoom-in, zoom-in);
    transition: scale 0.6s cubic-bezier(0.2, 0.7, 0.3, 1) !important;
}

.project-card:hover .grid-cover-img {
    scale: 1.04;
}

.grid-num {
    position: absolute;
    left: 10px;
    top: 10px;
    min-width: 28px;
    height: 28px;
    padding: 0 8px;
    display: grid;
    place-items: center;
    border-radius: 14px;
    font-size: var(--XS);
    color: var(--light);
    background: color-mix(in srgb, var(--dark) 55%, transparent);
    -webkit-backdrop-filter: blur(6px);
    backdrop-filter: blur(6px);
    border: 1px solid color-mix(in srgb, white 18%, transparent);
    pointer-events: none;
}

.top {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 12px;
    width: 100%;
}

.text-wrapper {
    flex: 1;
    min-width: 0;
}

.desc {
    display: flex;
    flex-direction: column;
    gap: 12px;
}

.title {
    width: 100%;
    font-size: var(--S);
    font-weight: 600;
    line-height: 1.35;
}

.tech-stack {
    display: flex;
    justify-content: start;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
}

.stack-item {
    font-size: var(--XXS);
    border-radius: 40px;
    border: 1px solid rgba(255, 255, 255, 0.2);
    padding: 3px 10px;
    transition: all 0.3s ease-in-out;
}

.stack-item p {
    margin: 0;
}

.stack-item:hover {
    background: rgba(255, 255, 255, 0.05);
}

.year {
    flex: none;
    font-size: var(--XS);
    color: var(--gray-light);
}

@media screen and (max-width: 638px) {
    .project-card {
        padding: 10px;
        gap: 10px;
    }

    .top {
        flex-direction: column;
        gap: 6px;
    }

    .desc {
        align-items: flex-start;
        gap: 8px;
    }

    .title {
        font-size: var(--XS);
    }

    .tech-stack {
        gap: 4px;
    }

    .stack-item {
        padding: 2px 7px;
        font-size: 0.625rem;
    }

    .year {
        font-size: var(--XXS);
    }
}
</style>
