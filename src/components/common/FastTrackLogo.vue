<template>
    <!-- CADT overlapped by the Fast-Track program's own round logo; set the size of the circles with --size -->
    <div class="pair">
        <span class="cadt"><img src="/images/experience/cadt.png" alt="" /></span>
        <img class="program" src="/images/experience/fast-track.png" alt="" />
    </div>
</template>

<style scoped>
.pair {
    display: flex;
    flex-shrink: 0;
}

.cadt,
.program {
    width: var(--size, 64px);
    height: var(--size, 64px);
    border-radius: 50%;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.25);
}

.cadt {
    display: grid;
    place-items: center;
    background: #fff;
}

.cadt img {
    display: block;
    width: 60%;
    height: 60%;
}

.program {
    display: block;
    margin-left: calc(var(--size, 64px) * -0.17);
}
</style>
