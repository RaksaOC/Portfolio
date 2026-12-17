<template>
    <!-- the last picture of a shot, dissolving over the next one (core/showcase.js) -->
    <canvas id="stage-ghost" class="stage-ghost" aria-hidden="true"></canvas>
    <!-- the name of the theme just picked with T -->
    <Transition name="named">
        <p v-if="named" :key="prefs.look" class="theme-named stage-keep" role="status" :style="{ fontFamily: nameFontCss(look, locale) }">{{ lookName(look, locale) }}</p>
    </Transition>
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { prefs, ui } from '../../core/prefs';
import { findLook, lookName } from '../../themes';
import { nameFontCss } from '../../themes/fonts';

const { locale } = useI18n();
const look = computed(() => findLook(prefs.look));
const named = ref(false);
let timer = 0;
watch(() => ui.themeNamed, () => {
    named.value = true;
    clearTimeout(timer);
    timer = setTimeout(() => { named.value = false; }, 1700);
});
</script>

<style scoped>
.stage-ghost {
    position: fixed;
    inset: 0;
    z-index: -1;
    width: 100%;
    height: 100%;
    opacity: 0;
    pointer-events: none;
    filter: blur(20px);
    scale: 1.08;
}

.stage-ghost.sharp { /* a world's own cut draws it itself */
    filter: none;
    scale: 1;
}

.theme-named {
    position: fixed;
    left: 50%;
    bottom: 34px;
    z-index: 1600;
    translate: -50% 0;
    margin: 0;
    padding: 12px 30px;
    border-radius: 999px;
    font-size: var(--M);
    white-space: nowrap;
    color: var(--light);
    background: color-mix(in srgb, var(--dark) 42%, transparent);
    -webkit-backdrop-filter: blur(8px) saturate(var(--glass-sat, 170%));
    backdrop-filter: var(--lg-url, url(#liquid-glass)) blur(5px) saturate(var(--glass-sat, 170%)) brightness(1.06);
    border: 1px solid color-mix(in srgb, var(--accent, white) 40%, transparent);
    box-shadow: inset 0 1px 0 color-mix(in srgb, white 28%, transparent), 0 12px 30px rgba(0, 0, 0, 0.3);
    pointer-events: none;
}

.named-enter-active { transition: opacity 0.25s ease, scale 0.5s cubic-bezier(0.34, 1.6, 0.5, 1) !important; }
.named-leave-active { transition: opacity 0.4s ease, scale 0.4s ease !important; position: fixed; }
.named-enter-from, .named-leave-to { opacity: 0; scale: 0.86; }
</style>

<style>
/* losing and finding focus between shots; a little larger, so the blur has no pale rim */
#bg-root {
    transition: filter 0.9s ease-in-out, scale 1.1s ease-in-out;
}
html.stage-soft #bg-root {
    filter: blur(20px);
    scale: 1.08;
}
</style>
