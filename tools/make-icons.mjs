// Erzeugt die PWA-Icons aus einem SVG-Motiv (Klötzchen-Funke auf Leiterbahn).
// sharp ist nur Dev-Werkzeug; zur Laufzeit braucht das Spiel keine Icon-Quelldatei.
import sharp from 'sharp';
import { mkdir, writeFile } from 'node:fs/promises';

await mkdir('icons', { recursive: true });

const MOTIV = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d4741"/><stop offset="1" stop-color="#0d1f1c"/></linearGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6bf52"/><stop offset="1" stop-color="#e08a3a"/></linearGradient>
    <radialGradient id="glow" cx="0.5" cy="0.46" r="0.5"><stop offset="0" stop-color="#ffb35c" stop-opacity="0.6"/><stop offset="1" stop-color="#ffb35c" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="512" height="512" rx="112" fill="url(#bg)"/>
  <circle cx="256" cy="238" r="200" fill="url(#glow)"/>
  <g stroke="#3f8f7f" stroke-width="10" stroke-linecap="round" fill="none" opacity="0.85">
    <path d="M64 388 H150 V336"/>
    <path d="M448 388 H362 V336"/>
    <path d="M96 132 H160 V176"/>
    <path d="M416 132 H352 V176"/>
  </g>
  <g fill="#f0b34a">
    <circle cx="64" cy="388" r="12"/><circle cx="448" cy="388" r="12"/>
    <circle cx="96" cy="132" r="12"/><circle cx="416" cy="132" r="12"/>
  </g>
  <ellipse cx="256" cy="398" rx="118" ry="15" fill="#0a1614" opacity="0.55"/>
  <rect x="118" y="400" width="276" height="44" rx="14" fill="#c9783a"/>
  <rect x="118" y="394" width="276" height="36" rx="14" fill="#f0b34a"/>
  <g fill="#d99a3c">
    <circle cx="168" cy="412" r="9"/><circle cx="256" cy="412" r="9"/><circle cx="344" cy="412" r="9"/>
  </g>
  <path d="M256 128 V74" stroke="#f4b740" stroke-width="14" stroke-linecap="round"/>
  <circle cx="256" cy="62" r="26" fill="#ffe08a"/>
  <circle cx="256" cy="62" r="14" fill="#fff3d0"/>
  <rect x="98" y="262" width="48" height="66" rx="16" fill="#e8752e"/>
  <rect x="366" y="262" width="48" height="66" rx="16" fill="#c85f24"/>
  <rect x="184" y="352" width="50" height="48" rx="14" fill="#2b5a50"/>
  <rect x="278" y="352" width="50" height="48" rx="14" fill="#2b5a50"/>
  <rect x="150" y="212" width="212" height="168" rx="42" fill="url(#gold)"/>
  <rect x="150" y="212" width="212" height="52" rx="26" fill="#ffd071" opacity="0.55"/>
  <circle cx="196" cy="212" r="16" fill="#f4b740"/>
  <circle cx="316" cy="212" r="16" fill="#f4b740"/>
  <rect x="214" y="304" width="84" height="56" rx="16" fill="#2f6d5c"/>
  <circle cx="256" cy="332" r="16" fill="#ffe9b8"/>
  <rect x="182" y="240" width="62" height="62" rx="20" fill="#fff3d6"/>
  <rect x="268" y="240" width="62" height="62" rx="20" fill="#fff3d6"/>
  <rect x="200" y="258" width="26" height="30" rx="10" fill="#2b1a12"/>
  <rect x="286" y="258" width="26" height="30" rx="10" fill="#2b1a12"/>
</svg>`;

const motivPng = await sharp(Buffer.from(MOTIV)).resize(512, 512).png().toBuffer();
await sharp(motivPng).png({ compressionLevel: 9 }).toFile('icons/icon-512.png');
await sharp(motivPng).resize(192, 192).png({ compressionLevel: 9 }).toFile('icons/icon-192.png');
await sharp(motivPng).resize(180, 180).png({ compressionLevel: 9 }).toFile('icons/apple-touch-icon.png');

// Maskable: Motiv mit Sicherheitsrand auf dunklem Grün.
const maskable = await sharp({
  create: { width: 512, height: 512, channels: 4, background: '#102a2c' },
})
  .composite([{ input: await sharp(motivPng).resize(400, 400).png().toBuffer(), left: 56, top: 56 }])
  .png({ compressionLevel: 9 })
  .toBuffer();
await sharp(maskable).toFile('icons/icon-maskable-512.png');

// Favicon im Klötzchen-Stil.
const favicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="14" fill="#102a2c"/>
  <rect x="13" y="22" width="38" height="27" rx="6" fill="#e8752e"/>
  <rect x="13" y="22" width="38" height="9" rx="4" fill="#f4b740"/>
  <circle cx="24" cy="18" r="6" fill="#f4b740"/>
  <circle cx="40" cy="18" r="6" fill="#f4b740"/>
  <circle cx="24" cy="36" r="5" fill="#fff0cf"/><circle cx="40" cy="36" r="5" fill="#fff0cf"/>
  <circle cx="24" cy="36" r="2" fill="#2b1a12"/><circle cx="40" cy="36" r="2" fill="#2b1a12"/>
  <path d="M27 43q5 4 10 0" stroke="#7a3418" stroke-width="3" fill="none" stroke-linecap="round"/>
</svg>`;
await sharp(Buffer.from(favicon)).resize(64, 64).png().toFile('icons/favicon.png');
await writeFile('icons/favicon.svg', favicon);
console.log('Icons erzeugt.');
