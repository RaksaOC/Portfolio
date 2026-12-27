<template>
    <!-- The page going dark while another theme is fetched (services/changeLook.ts); the loading screen takes over from here -->
    <Transition name="leaving">
        <div v-if="look" class="leaving" role="status"><b :key="look.id" :style="{ fontFamily: nameFontCss(look, locale), color: look.sw.dark[1] }">{{ lookName(look, locale) }}</b></div>
    </Transition>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { leaving } from '../../services/changeLook';
import { findLook, lookName } from '../../themes';
import { nameFontCss } from '../../themes/fonts';

const { locale } = useI18n();
const look = computed(() => (leaving.look === null ? null : findLook(leaving.look)));
</script>

<style scoped>
.leaving {
    position: fixed;
    inset: 0;
    z-index: 100000; /* over Settings too */
    display: grid;
    place-items: center;
    background: #000;
}

.leaving b {
    font-size: clamp(2rem, 6vw, 4.5rem);
    animation: step 0.35s cubic-bezier(0.34, 1.5, 0.5, 1);
}

@keyframes step { from { opacity: 0; scale: 0.8; } }

.leaving-enter-active { transition: opacity 0.28s ease !important; }
.leaving-enter-from { opacity: 0; }
@media (prefers-reduced-motion: reduce) { .leaving b { animation: none; } }
</style>
