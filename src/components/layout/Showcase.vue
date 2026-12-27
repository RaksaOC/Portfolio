<template>
    <!-- the last picture of a shot, dissolving over the next one (services/showcase.ts) -->
    <canvas id="stage-ghost" class="stage-ghost" aria-hidden="true"></canvas>
</template>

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
