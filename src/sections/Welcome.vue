<template>
  <div class="welcome" id="welcome">
    <div class="name-wrapper">
      <p class="name lName">{{ $t('name.last') }}</p>
      <p class="name fName">{{ $t('name.first') }}</p>
    </div>
  </div>
  <!-- the same name in the same place on the loading screen (services/boot.ts), in letters that can move one by one -->
  <Teleport v-if="covered" to="#boot">
    <div class="welcome" aria-hidden="true">
      <div class="name-wrapper">
        <p v-for="(w, i) in words" :key="i" class="name" :class="i ? 'fName' : 'lName'" :style="{ fontFamily: font }"><u v-for="(ch, n) in w" :key="n" :style="{ '--i': n + i * 3 }">{{ ch }}</u></p>
      </div>
    </div>
    <ThemeIntro />
  </Teleport>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import ThemeIntro from '../components/settings/ThemeIntro.vue'
import { intro, prefs } from '../state/prefs'
import { booted } from '../services/boot'
import { findLook } from '../themes'
import { displayFontCss } from '../themes/fonts'

const { t, locale } = useI18n()
const covered = ref(true)
booted.then(() => { covered.value = false })
const letters = (word: string) => { try { return [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(word)].map((s) => s.segment) } catch { return [word] } }
const words = computed(() => [t('name.last'), t('name.first')].map(letters))
// While the ring turns, the name tries on each passing theme's heading font (jackpot style): the Latin display face in
// English, the theme's Khmer display face in Khmer. Set on the lines themselves: the Khmer heading rule targets .name directly.
const font = computed(() => {
  const look = findLook(intro.preview ?? prefs.look)
  if (locale.value === 'km') return `"${look.kmFonts.display}", var(--km-body), sans-serif`
  return displayFontCss(look) || 'var(--poppins)'
})
defineProps({
  lName: String,
  fName: String
})
</script>

<style scoped>
.welcome {
  width: 100%;
  height: 100vh;
  background-color: none;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: left;
  position: relative;
  overflow: hidden;
  z-index: 10;
  transition: all 0.2s ease-in-out;
}

.name-wrapper {
  background-color: transparent;
  position: relative;
  font-size: var(--XXXL);
  font-family: var(--poppins);
  color: var(--light);
  user-select: none;
  opacity: 1; /* Ensure it's visible */
  padding: 20px;
}

.name {
  background: transparent !important;
  transform: translate3d(0, 0, 0); /* Improve animation performance */
}

.lName {
  animation: slide-in-from-left 0.8s ease-out forwards;
}

.fName {
  animation: slide-in-from-right 0.8s ease-out forwards;
}

@keyframes slide-in-from-left {
  from {
    opacity: 0;
    transform: translateX(-100vw);
  }
  to {
    opacity: 1;
    transform: translateX(0);
  }
}

@keyframes slide-in-from-right {
  from {
    opacity: 0;
    transform: translateX(100vw);
  }
  to {
    opacity: 1;
    transform: translateX(0);
  }
}



@media screen and (max-width: 968px) {
  .name-wrapper {
    font-size: var(--XXL);
  }
}

@media screen and (max-width: 638px) {
  .name-wrapper {
    font-size: var(--XL);
  }
}

@media screen and (max-width: 398px) {
  .name-wrapper {
    font-size: 56px;
  }
}
</style>
