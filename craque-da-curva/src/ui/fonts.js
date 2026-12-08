// Fontes reais embutidas (Barlow e Barlow Condensed, SIL Open Font License, via @fontsource).
import bc500 from '@fontsource/barlow-condensed/files/barlow-condensed-latin-500-normal.woff2';
import bc600 from '@fontsource/barlow-condensed/files/barlow-condensed-latin-600-normal.woff2';
import bc700 from '@fontsource/barlow-condensed/files/barlow-condensed-latin-700-normal.woff2';
import bc800 from '@fontsource/barlow-condensed/files/barlow-condensed-latin-800-normal.woff2';
import b500 from '@fontsource/barlow/files/barlow-latin-500-normal.woff2';
import b600 from '@fontsource/barlow/files/barlow-latin-600-normal.woff2';
import b700 from '@fontsource/barlow/files/barlow-latin-700-normal.woff2';

export function installFonts() {
  const face = (fam, w, url) => `@font-face{font-family:'${fam}';font-style:normal;font-weight:${w};font-display:block;src:url(${url}) format('woff2');}`;
  const css = [face('Barlow Condensed', 500, bc500), face('Barlow Condensed', 600, bc600), face('Barlow Condensed', 700, bc700), face('Barlow Condensed', 800, bc800),
    face('Barlow', 500, b500), face('Barlow', 600, b600), face('Barlow', 700, b700)].join('\n');
  const st = document.createElement('style'); st.id = 'cc-fonts'; st.textContent = css; document.head.appendChild(st);
  return Promise.all(['500 20px "Barlow Condensed"', '700 20px "Barlow Condensed"', '800 20px "Barlow Condensed"', '600 20px "Barlow"'].map((f) => document.fonts.load(f))).catch(() => {});
}
