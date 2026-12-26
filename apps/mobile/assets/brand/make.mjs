// Draws the icon and splash art. Run from the repository root:
// node apps/mobile/assets/brand/make.mjs
import sharp from "sharp";
import { fileURLToPath } from "node:url";

const here = (name) => fileURLToPath(new URL(name, import.meta.url));
// The same mark as screens/Arrival.tsx, in a 48 by 36 frame.
const lines =
  "M12 19A12 12 0 0 1 36 19M24 0V5M13 3L15 7M4 10L9 13M35 3L33 7M44 10L39 13M2 23Q13 19 24 23T46 23M2 30Q13 26 24 30T46 30";
const mark = (size, width, color, stroke = 1.7) =>
  `<g transform="translate(${(size - width) / 2} ${(size - width * 0.66) / 2}) scale(${width / 48})"><path d="${lines}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round"/></g>`;
const svg = (size, body) =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${body}</svg>`,
  );
// Dusk over the river: a low sun, its light on the water, one paper boat.
const dusk = `<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#17474A"/><stop offset=".62" stop-color="#4F7F74"/><stop offset="1" stop-color="#E9B26B"/></linearGradient>
<linearGradient id="water" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2E6663"/><stop offset="1" stop-color="#0E2F33"/></linearGradient>
<radialGradient id="glow"><stop offset="0" stop-color="#FFE3A3" stop-opacity=".95"/><stop offset="1" stop-color="#FFD27A" stop-opacity="0"/></radialGradient></defs>`;
const back = `${dusk}<rect width="1024" height="1024" fill="url(#sky)"/><rect y="560" width="1024" height="464" fill="url(#water)"/>`;
const scene = `<g>
<clipPath id="above"><rect width="1024" height="560"/></clipPath>
<circle cx="512" cy="500" r="310" fill="url(#glow)" clip-path="url(#above)"/>
<circle cx="512" cy="500" r="176" fill="#FFE7B0" clip-path="url(#above)"/>
<g stroke="#FFE7B0" stroke-linecap="round" fill="none" stroke-width="18">
<path d="M322 738Q417 712 512 738T702 738" opacity=".95"/>
<path d="M392 800Q452 782 512 800T632 800" opacity=".6"/></g>
<g stroke-linejoin="round" transform="translate(-153.6 -221.6) scale(1.3)"><path d="M512 520L588 640H436Z" fill="#FFF9EC"/><path d="M512 520L588 640H512Z" fill="#E8D6B4"/>
<path d="M368 616L436 640H588L656 616L592 706H432Z" fill="#FFF9EC"/><path d="M512 640H588L656 616L592 706H512Z" fill="#E8D6B4"/></g></g>`;
const png = (name, size, body, out = size) =>
  sharp(svg(size, body)).resize(out).png().toFile(here(name));
await sharp(svg(1024, back + scene))
  .flatten({ background: "#17474A" })
  .removeAlpha()
  .png()
  .toFile(here("icon.png"));
await png("back.png", 1024, back);
await png(
  "front.png",
  1024,
  `<defs><radialGradient id="glow"><stop offset="0" stop-color="#FFE3A3" stop-opacity=".95"/><stop offset="1" stop-color="#FFD27A" stop-opacity="0"/></radialGradient></defs>${scene}`,
);
await png("mono.png", 1024, mark(1024, 470, "#fff", 2.4));
await png("splash.png", 1024, mark(1024, 512, "#18372C"));
await png("splash-dark.png", 1024, mark(1024, 512, "#F5EBD9"));
await png("notice.png", 96, mark(96, 84, "#fff", 2.6));
