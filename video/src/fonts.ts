import { continueRender, delayRender } from "remotion";
import "@fontsource/montserrat/latin-ext-300.css";
import "@fontsource/montserrat/latin-ext-400.css";
import "@fontsource/montserrat/latin-ext-600.css";
import "@fontsource/montserrat/latin-ext-700.css";
import "@fontsource/montserrat/latin-ext-800.css";
import "@fontsource/montserrat/latin-300.css";
import "@fontsource/montserrat/latin-400.css";
import "@fontsource/montserrat/latin-600.css";
import "@fontsource/montserrat/latin-700.css";
import "@fontsource/montserrat/latin-800.css";
import "@fontsource/manrope/latin-ext-400.css";
import "@fontsource/manrope/latin-ext-500.css";
import "@fontsource/manrope/latin-ext-600.css";
import "@fontsource/manrope/latin-ext-700.css";
import "@fontsource/manrope/latin-400.css";
import "@fontsource/manrope/latin-500.css";
import "@fontsource/manrope/latin-600.css";
import "@fontsource/manrope/latin-700.css";
import "@fontsource/cormorant-garamond/latin-ext-500-italic.css";
import "@fontsource/cormorant-garamond/latin-500-italic.css";

// Türkçe karakterlerin (ğ ş ı İ ö ü ç â) doğru fonttan çizildiğinden emin olmak için
// tüm ağırlıkları render başlamadan yükle.
const SAMPLE = "ĞğŞşİıÖöÜüÇçÂâ Aralık hikâyeni";
const handle = delayRender("fonts");
const specs = [
  "300 40px Montserrat", "400 40px Montserrat", "600 40px Montserrat", "700 40px Montserrat", "800 40px Montserrat",
  "400 40px Manrope", "500 40px Manrope", "600 40px Manrope", "700 40px Manrope",
  "italic 500 40px 'Cormorant Garamond'",
];
Promise.all(specs.map((s) => document.fonts.load(s, SAMPLE)))
  .then(() => document.fonts.ready)
  .then(() => continueRender(handle))
  .catch((e) => {
    console.error(e);
    continueRender(handle);
  });
