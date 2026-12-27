import { createApp } from "vue";
import "./styles/global.css";
import "./styles/boot.css"; // the loading screen, one per theme
import "./themes"; // every theme's CSS (palettes, card shapes), after the global styles
import App from "./App.vue";
import AOS from "aos";
import "aos/dist/aos.css"; // Import AOS CSS
import { i18n } from "./i18n";
import "./vendor/liquidglass/components.js"; // registers <lg-switch> etc.
import "./core/gfx"; // graphics settings -> glass CSS variables
import { initGlassTap } from "./core/glassTap";
import { initFavicon } from "./core/favicon";
import { startBoot } from "./core/boot";

const app = createApp(App);
app.use(i18n);
app.mount("#app");
startBoot(); // the loading screen: opens once everything has been drawn behind it
initGlassTap();
initFavicon();

const isMobile = window.innerWidth <= 768;

AOS.init({
  duration: isMobile ? 1200 : 800,
  easing: isMobile ? "ease-in-out-back" : "ease-in-out-sine",
  once: isMobile,
  mirror: false,
});
