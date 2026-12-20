<template>
    <div class="about-section">
        <SectionIcon icon="about" :image="PORTRAITS" />
        <div class="about-layout" id="about">
            <div class="bio-card" ref="aboutMeCard" data-aos="fade-right">
                <p class="bio-title">{{ $t('about.title') }}</p>
                <br>
                <div class="bio-details" data-ai="about" data-ai-mark="text">
                    <p><span>1</span> {{ $t('about.p1') }}</p>
                    <p><span>2</span> {{ $t('about.p2') }}</p>
                    <p><span>3</span> {{ $t('about.p3') }}</p>
                </div>
                <div class="studying" data-ai="about:studying" data-ai-mark="text">
                    <FastTrackLogo class="studying-logo" />
                    <div>
                        <p class="studying-label">{{ $t('about.studying') }}</p>
                        <p class="studying-program">{{ $t('about.program') }}</p>
                        <p class="studying-label">{{ $t('about.programAt') }}</p>
                    </div>
                </div>
            </div>

            <div class="side-cards-wrapper">

                <div class="stats-card" data-ai="about:stats" ref="accoladesCard" data-aos="fade-left">
                    <p class="stats-title">{{ $t('about.statsTitle') }}</p>
                    <br>
                    <div class="stats-content">
                        <div class="stat-commits">
                            <p class="stat-label">{{ $t('about.contributions') }}</p>
                            <p class="stat-number">5K+</p>
                        </div>
                        <div class="stat-projects">
                            <p class="stat-label">{{ $t('about.projects') }}</p>
                            <p class="stat-number">20+</p>
                        </div>
                        <div class="stat-experience">
                            <p class="stat-label">{{ $t('about.yoe') }}</p>
                            <p class="stat-number">3+</p>
                        </div>
                    </div>
                </div>
                <div class="tech-card" data-ai="about:tech" ref="favoriteTechCard" data-aos="fade-up">
                    <p class="tech-title">{{ $t('about.techTitle') }}</p>
                    <br>
                    <div class="tech-slider-wrapper" ref="sliderRef" :class="{ offscreen: !sliderOnScreen }">
                        <div class="tech-slider">
                            <div v-for="item in favoriteTech" :key="item.name" class="tech-slider-item">
                                <img :src="item.image" :alt="item.name" />
                                <p>{{ item.name }}</p>
                            </div>
                            <!-- duplicate for seamless loop -->
                            <div v-for="item in favoriteTech" :key="item.name + '_dup'" class="tech-slider-item">
                                <img :src="item.image" :alt="item.name" />
                                <p>{{ item.name }}</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>

<script>
import { ref, onMounted, onBeforeUnmount } from 'vue';
import SectionIcon from '../components/common/SectionIcon.vue';
import FastTrackLogo from '../components/common/FastTrackLogo.vue';
import { favoriteTech } from '../data/skills';

// Background-removed portraits for the photo card; it shows a random one and swaps every 10 s (SectionIcon.vue)
const PORTRAITS = ['02', '03', '04', '05', '06', '09', '10', '11', '12', '13']
    .map((n) => `/images/profile/portraits/portrait-${n}.png`);

export default {
    name: 'About',
    components: {
        SectionIcon,
        FastTrackLogo
    },
    setup() {
        const aboutMeCard = ref(null);
        const favoriteTechCard = ref(null);
        const accoladesCard = ref(null);
        // the marquee only runs while on screen: an endless animation keeps the page re-compositing
        // (and every glass panel re-filtering) even when it's scrolled away
        const sliderRef = ref(null);
        const sliderOnScreen = ref(false);
        let sliderIO = null;
        onBeforeUnmount(() => sliderIO?.disconnect());

        onMounted(() => {
            if (sliderRef.value) {
                sliderIO = new IntersectionObserver(([e]) => { sliderOnScreen.value = e.isIntersecting; });
                sliderIO.observe(sliderRef.value);
            }
            const cards = [aboutMeCard.value, favoriteTechCard.value, accoladesCard.value];

            const handleOnMouseMove = (e) => {
                const { currentTarget: target } = e;
                const rect = target.getBoundingClientRect();
                const x = e.clientX - rect.left;
                const y = e.clientY - rect.top;

                target.style.setProperty("--mouse-x", `${x}px`);
                target.style.setProperty("--mouse-y", `${y}px`);
            };

            cards.forEach(card => {
                if (card) {
                    card.addEventListener("mousemove", handleOnMouseMove);
                }
            });
        });

        return {
            aboutMeCard,
            favoriteTechCard,
            accoladesCard,
            favoriteTech,
            PORTRAITS,
            sliderRef,
            sliderOnScreen,
        };
    }
};
</script>

<style scoped>
#about {
    scroll-margin-top: 420px;
}

.about-section {
    position: relative;
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    align-items: center;
    z-index: 1;
    width: 100%;
    min-height: 100vh;
}

.about-layout {
    display: flex;
    justify-content: center;
    align-items: center; /* each column keeps its own height; About Me sits in the middle of the right two */
    width: 100%;
    bottom: 0;
    gap: 20px;
    font-family: var(--poppins);
    color: var(--light);
    font-size: var(--M);
    /* flex-wrap: wrap; */
}

.bio-card {
    width: 50%;
    justify-content: start;
}

.side-cards-wrapper {
    width: 50%;
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-direction: column;
    gap: 20px;
}

/* .hobby {
    width: 100%;
    height: 50%;
} */

.tech-card {
    width: 100%;
    flex: 1 1 auto;
    display: flex;
    flex-direction: column;
    align-items: center;
}

.tech-slider-wrapper {
    overflow: hidden;
    padding: 10px 0;
    width: 100%;
}

.tech-slider {
    display: flex;
    align-items: center;
    width: max-content;
    animation: favorite-slide 18s linear infinite;
}

.tech-slider-wrapper.offscreen .tech-slider {
    animation-play-state: paused;
}

.tech-slider-item {
    display: flex;
    flex-direction: column;
    align-items: center;
    margin: 0 20px;
    gap: 10px;
}

.tech-slider-item img {
    width: 48px;
    height: 48px;
    object-fit: contain;
}

.tech-slider-item p {
    color: var(--light);
    font-size: var(--XS);
    font-family: var(--poppins);
    text-align: center;
}

.tech-title,
.stats-title,
.bio-title {
    font-size: 22px;
}

@keyframes favorite-slide {
    from {
        transform: translateX(0);
    }

    to {
        transform: translateX(-50%);
    }
}

.stats-card {
    width: 100%;
    flex: 1 1 auto;
}

.bio-card,
.tech-card,
.stats-card {
    border-radius: 0px;
    /* Glassmorphism Effect */
    background: rgba(255, 255, 255, 0.1);
    /* Light transparent background */
    backdrop-filter: blur(5px);
    /* Blurry effect */
    -webkit-backdrop-filter: blur(5px);
    /* Safari support */
    border: 1px solid rgba(255, 255, 255, 0.2);
    /* Subtle border */
    box-shadow: 0 4px 10px rgba(0, 0, 0, 0.2);
    /* Soft shadow */
    display: flex;
    /* justify-content: center; */
    flex-direction: column;
    align-items: center;
    padding: 20px;
    position: relative;
}

.bio-card:hover::before,
.tech-card:hover::before,
.stats-card:hover::before {
    opacity: 1;
    cursor: var(--cursor-crosshair, crosshair);
}

.bio-card::before,
.tech-card::before,
.stats-card::before {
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

span {
    color: var(--gray-light);
}

.bio-details,
.hobby-desc {
    display: flex;
    flex-direction: column;
    gap: 14px;
    font-size: var(--S);
    padding: 4px 10px 10px;
    width: 100%;
}

.studying {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    padding: 6px 10px 0;
}

.studying-logo {
    --size: 56px;
}

.studying-label {
    font-size: var(--XS);
    color: var(--gray-light);
}

.studying-program {
    font-size: var(--S);
    font-weight: 600;
}

.stats-card {
    width: 100%;
}

.stats-content {
    display: flex;
    justify-content: center;
    align-items: center;
    width: 100%;
}

.stats-content div {
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    width: 33%;
    padding: 5px;
    gap: 10px;
}

.stat-commits {
    border-right: 2px solid var(--gray-light) !important;
}

.stat-experience {
    border-left: 2px solid var(--gray-light) !important;
}

.stat-label {
    font-size: var(--S);
}

@media screen and (max-width: 1000px) {
    #about {
        scroll-margin-top: 150px;
    }

    .about-layout {
        flex-wrap: wrap;
    }

    .bio-card,
    .tech-card,
    .stats-card,
    .side-cards-wrapper {
        width: 90vw;
    }
}


@media screen and (max-width: 628px) {
    .studying-logo {
        --size: 50px;
    }

    .bio-card,
    .tech-card,
    .stats-card {
        font-size: var(--M);
    }

    .bio-details,
    .hobby-desc,
    .stats-content {
        font-size: var(--XS);
    }

    .stat-label {
        text-align: center;
    }

}

@media screen and (max-width: 398px) {
    .stats-content {
        flex-direction: column;
        justify-content: center;
        align-items: center;
        gap: 20px;
    }

    .stats-content div {
        width: max-content;
        min-width: 33%;
    }

    .stat-commits {
        border-right: none !important;
        border-bottom: 2px solid var(--gray-light) !important;
        gap: 20px;
        padding-bottom: 20px !important;
    }

    .stat-projects {
        border-bottom: 2px solid var(--gray-light) !important;
        gap: 20px;
        padding-bottom: 20px !important;
    }

    .stat-experience {
        border-left: none !important;
        gap: 20px;
        padding-bottom: 20px !important;
    }
}
</style>