#!/usr/bin/env node
import sharp from 'sharp';

const WIDTH = 1200;
const HEIGHT = 630;

const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}">
  <rect width="${WIDTH}" height="${HEIGHT}" fill="#fcfcfc"/>
  <rect x="0" y="0" width="${WIDTH}" height="14" fill="#2563eb"/>
  <rect x="96" y="240" width="420" height="26" rx="13" fill="#18181b"/>
  <rect x="96" y="300" width="620" height="16" rx="8" fill="#52525b"/>
  <rect x="96" y="336" width="500" height="16" rx="8" fill="#e4e4e7"/>
  <circle cx="1010" cy="300" r="120" fill="none" stroke="#2563eb" stroke-width="14"/>
</svg>`;

await sharp(Buffer.from(svg)).png().toFile('public/og-default.png');
console.log(`make-og: wrote public/og-default.png (${WIDTH}x${HEIGHT})`);
