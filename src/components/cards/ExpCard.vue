<template>
    <div class="exp-card" :data-aos="aos" :data-aos-offset="offset">
        <div class="head">
            <div class="place">{{ place }}</div>
            <FastTrackLogo v-if="fastTrack" class="logo-pair" />
            <img v-else-if="logo" class="logo" :src="logo" alt="" />
        </div>
        <div class="role-duration">
            <div class="role">{{ role }}</div>
            <div class="duration">{{ duration }}</div>
        </div>
        <div class="desc">{{ desc }}</div>
    </div>
</template>

<script setup lang="ts">
import FastTrackLogo from '../common/FastTrackLogo.vue';

defineProps({
    place: String,
    logo: String,
    fastTrack: Boolean, // show the CADT + Fast-Track circles instead of `logo`
    role: String,
    desc: String,
    duration: String,
    offset: Number,
    aos: String
})
</script>

<style scoped>
.exp-card {
    font-family: var(--poppins);
    color: var(--light);
    display: flex;
    flex-direction: column;
    gap: 10px;
    max-width: 400px;
}

.head {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 14px;
}

/* white tile, so dark logos stay readable on every theme */
.logo {
    flex-shrink: 0;
    width: 58px;
    height: 58px;
    padding: 6px;
    box-sizing: border-box;
    object-fit: contain;
    border-radius: 12px;
    background: #fff;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.25);
}

.logo-pair {
    --size: 70px;
}

.place {
    font-size: var(--M);
    color: var(--light);
    font-weight: 600;
}

.role-duration {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 10px;
}

.role {
    font-size: var(--S);
    color: var(--gray-light);
    font-weight: 500;
}

.duration {
    font-size: var(--S);
    color: var(--gray-light);
    white-space: nowrap;
}

.desc {
    font-size: var(--XS);
    line-height: 1.5; /* a number, so lines can be counted (Experience.vue) */
    color: var(--light);
}

/* phones: compact, so a card fits above or below the timeline (Experience.vue zigzag) */
@media screen and (max-width: 768px) {
    .exp-card {
        gap: 6px;
    }

    .place {
        font-size: 1.1rem;
        line-height: 1.3;
    }

    .head {
        gap: 10px;
    }

    .logo {
        width: 42px;
        height: 42px;
        padding: 4px;
        border-radius: 9px;
    }

    .logo-pair {
        --size: 52px;
    }

    .role-duration {
        flex-wrap: wrap;
        justify-content: flex-start;
        gap: 0 10px;
    }

    .role,
    .duration {
        font-size: 0.82rem;
    }

    .desc {
        font-size: 0.8rem;
        line-height: 1.45;
    }
}
</style>
