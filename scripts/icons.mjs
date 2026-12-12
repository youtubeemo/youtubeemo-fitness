// Erzeugt PNG-Icons aus public/icons/icon.svg (einmalig ausführen, PNGs werden eingecheckt). Benötigt "sharp".
import sharp from 'sharp';
import fs from 'node:fs';
const svg = fs.readFileSync('public/icons/icon.svg');
const out = [
  ['icon-192.png', 192, 0],
  ['icon-512.png', 512, 0],
  ['apple-touch-icon.png', 180, 0],
  ['icon-maskable-512.png', 512, 0.1],
];
for (const [name, size, pad] of out) {
  const inner = Math.round(size * (1 - pad * 2));
  const img = await sharp(svg).resize(inner, inner).png().toBuffer();
  await sharp({ create: { width: size, height: size, channels: 4, background: '#000000' } })
    .composite([{ input: img, gravity: 'center' }])
    .png()
    .toFile(`public/icons/${name}`);
}
console.log('Icons erzeugt');
