<template>
    <footer class="footer" data-aos="fade-down">
        <div class="footer-content">
            <div class="footer-left">
                <a href="#welcome" class="logo footer-logo">{{ $t('nav.brand') }}</a>
                <!-- <span class="copyright"></span> -->
            </div>
            <nav class="footer-nav">
                <a href="#home">{{ $t('nav.home') }}</a>
                <a href="#about">{{ $t('nav.about') }}</a>
                <a href="#skills">{{ $t('nav.skills') }}</a>
                <a href="#projects">{{ $t('nav.projects') }}</a>
                <a href="#experience">{{ $t('nav.experience') }}</a>
                <a href="#contact">{{ $t('nav.contact') }}</a>
            </nav>
        </div>
    </footer>
</template>

<script setup lang="ts">
defineOptions({ name: 'Footer' });
</script>

<style scoped>
.footer {
    width: 100%;
    border-top: 1px solid rgb(245, 245, 245, 0.2);
    padding: 20px;
    margin-top: 300px;
    margin-bottom: 100px;
}

.footer-content {
    display: flex;
    justify-content: space-between;
    align-items: center;
    max-width: 1000px;
    margin: 0 auto;

    gap: 20px;
}

.footer-left {
    display: flex;
    flex-direction: column;
    gap: 20px;
}

.logo {
    font-size: var(--L);
    font-family: var(--poppins);
    color: var(--light);
    text-decoration: none;
}

.copyright {
    font-size: var(--S);
    font-family: var(--poppins);
    color: var(--light);
}

.footer-nav {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 20px;
    font-family: var(--poppins);
    font-size: var(--S);
}

.footer-nav a {
    position: relative;
    text-decoration: none;
    color: var(--light);
}

.footer-nav a:before {
    content: "";
    position: absolute;
    bottom: -5px;
    height: 2px;
    width: 100%;
    background: var(--gray-light);
    border-radius: 50px;
    transform: scaleX(0);
    transition: transform 0.2s linear;
}

.footer-nav a:hover::before {
    transform: scaleX(1);
}

@media screen and (max-width: 1000px) {
    .footer {
        width: 90vw;
        text-align: center;
    }

    .footer-nav {
        flex-wrap: wrap;
        justify-content: center;
        align-items: center;
    }
}

@media screen and (max-width: 638px) {
    .footer-content {
        flex-wrap: wrap-reverse;
        justify-content: center;
        gap: 50px;
    }
}
</style>