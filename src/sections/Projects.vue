<template>
  <div class="projects" data-aos-delay="500">
    <SectionIcon icon="projects" :title="$t('nav.projects')" />

    <!-- Tab Navigation -->
    <!-- AOS lives on the inner pill: Vue re-renders this element's classes and would wipe AOS's "aos-animate". -->
    <div class="tab-container" :class="{ raised: ui.navCompact, nudged: ui.navDrip && !ui.navCompact }">
      <div class="tab-wrapper" data-aos="zoom-in-down">
        <i class="glass-bg" aria-hidden="true"></i>
        <div class="tab-indicator" :style="tabIndicatorStyle"></div>
        <button class="tab-button" :class="{ active: activeTab === 'featured' }" @click="setTab('featured')">
          {{ $t('projects.featured') }}
        </button>
        <button class="tab-button" :class="{ active: activeTab === 'all' }" @click="setTab('all')">
          {{ $t('projects.all') }}
        </button>
      </div>
    </div>

    <div class="projects-wrapper" id="projects">
      <!-- Switching tabs replays a staggered entrance on every card (alternating two identical
           keyframes restarts the animation without remounting the cards, so their scroll animations keep working) -->
      <div v-for="(project, index) in displayedProjects" :key="project.number" class="card-slot"
        :style="{ '--i': Math.min(index, 8), animationName: tabSwitches ? (tabSwitches % 2 ? 'card-in-a' : 'card-in-b') : 'none' }">
        <ProjectCard :project="project" :displayNumber="index + 1" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import { useI18n } from 'vue-i18n';
import SectionIcon from '../components/common/SectionIcon.vue';
import ProjectCard from '../components/cards/ProjectCard.vue';
import { ui } from '../state/prefs';
import { projects, descKeys, featuredProjectNumbers } from '../data/projects';

const activeTab = ref('featured');
const tabSwitches = ref(0);
const setTab = (tab: string) => {
  if (tab === activeTab.value) return;
  activeTab.value = tab;
  tabSwitches.value++;
};
const { t } = useI18n();

const showAll = () => setTab('all'); // the AI chat is showing a project that isn't featured (services/chat/actions.ts)
onMounted(() => window.addEventListener('ai:all-projects', showAll));
onBeforeUnmount(() => window.removeEventListener('ai:all-projects', showAll));

const displayedProjects = computed(() => {
  const list = activeTab.value === 'featured'
    ? featuredProjectNumbers.map(n => projects.find(project => project.number === n)).filter(project => project !== undefined)
    : projects;
  return list.map(project => ({ ...project, key: descKeys[project.number], description: t(`projects.items.${descKeys[project.number]}`) }));
});

const tabIndicatorStyle = computed(() => ({
  transform: activeTab.value === 'featured' ? 'translateX(0)' : 'translateX(calc(100% + 4px))',
}));

</script>


<style>
.projects {
  width: 100%;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  z-index: 1;
  scroll-margin-top: -800px;
  position: relative;
}

.tab-container {
  /* Sticky only within the Projects section (unsticks when Projects ends) */
  position: sticky;
  /* sits just below the fixed navbar (desktop bar ends at 118px, mobile bar at ~75px); when the navbar
     shrinks to its pill it rises into the free space at the top, and when the bar's settings drip grows out
     (it hangs to 172px) it steps down out of the way (.nudged) */
  top: 132px;
  z-index: 100;
  transition: top 0.7s cubic-bezier(0.34, 1.45, 0.45, 1) !important;
  width: 100%;
  display: flex;
  justify-content: center;
  align-items: center;
  margin-bottom: 30px;
  margin-top: 20px;
}

@media screen and (min-width: 1001px) {
  .tab-container.raised {
    top: 26px;
  }

  .tab-container.nudged {
    top: 184px;
  }
}

@media screen and (max-width: 1000px) {
  .tab-container {
    top: 88px;
  }
}

.tab-wrapper {
  position: relative;
  border-color: transparent !important; /* drawn by ::after (below) */
  background: rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(5px);
  -webkit-backdrop-filter: blur(5px);
  border: 1px solid rgba(255, 255, 255, 0.2);
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.2);
  border-radius: 50px;
  padding: 4px;
  display: flex;
  gap: 4px;
  overflow: hidden;
}

/* glass rule (themes/shared/base.css) adds an inset bottom line; the border layer below replaces it */
:root[data-glass][data-theme] .tab-wrapper {
  box-shadow:
    inset 0 1px 0 color-mix(in srgb, white calc(var(--glass-edge, 0.12) * 500%), transparent),
    inset 0 0 24px color-mix(in srgb, white calc(var(--glass-edge, 0.12) * 60%), transparent),
    0 10px 30px rgba(0, 0, 0, 0.25) !important;
}

.tab-wrapper::after {
  content: "";
  position: absolute;
  inset: 0;
  z-index: 2;
  border-radius: inherit;
  border: 1px solid var(--tab-edge);
  pointer-events: none;
}

.tab-container {
  --tab-edge: color-mix(in srgb, white calc(var(--glass-edge, 0.12) * 220%), transparent);
}

.tab-indicator {
  position: absolute;
  top: 4px;
  bottom: 4px;
  left: 4px;
  width: calc(50% - 6px);
  background: rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(5px);
  -webkit-backdrop-filter: blur(5px);
  border: 1px solid rgba(255, 255, 255, 0.2);
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.2);
  border-radius: 50px;
  transition: transform 0.25s ease;
  z-index: 0;
}

.tab-button {
  min-width: 180px;
  padding: 10px 30px;
  border: none;
  background: transparent;
  color: var(--light);
  font-family: var(--poppins);
  font-size: var(--S);
  cursor: var(--cursor-pointer, pointer);
  transition: opacity 0.3s ease;
  border-radius: 50px;
  position: relative;
  z-index: 1;
  flex: 1;
}

.tab-button:not(.active) {
  opacity: 0.7;
}

.tab-button:hover {
  opacity: 1;
}

.card-slot {
  width: 100%;
  height: 100%;
  display: flex;
  justify-content: center;
  animation-duration: 0.55s;
  animation-timing-function: cubic-bezier(0.34, 1.4, 0.5, 1);
  animation-fill-mode: both;
  animation-delay: calc(var(--i) * 55ms);
}

@keyframes card-in-a {
  from {
    opacity: 0;
    translate: 0 22px;
    scale: 0.97;
  }
}

@keyframes card-in-b {
  from {
    opacity: 0;
    translate: 0 22px;
    scale: 0.97;
  }
}

@media (prefers-reduced-motion: reduce) {
  .card-slot {
    animation: none !important;
  }
}

.projects-wrapper {
  /* two columns of tiles */
  width: 100%;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-items: start;
  gap: 20px;
  scroll-margin-top: 200px;
  overflow-x: visible;
}

@media screen and (max-width: 1000px) {
  .projects-wrapper {
    width: 90vw;
  }

  .tab-button {
    padding: 8px 20px;
    font-size: var(--XS);
    min-width: 140px;
  }
}

@media screen and (max-width: 638px) {
  .projects-wrapper {
    gap: 12px;
  }
}
</style>
