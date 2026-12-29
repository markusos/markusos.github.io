// Make web copies of photos. A canvas has no metadata, so the copies have no location data.
const fs = require('fs');
const { chromium } = require('@playwright/test');

const MAX_SIDE = 2000;

async function convert({ source, maxSide }) {
  const image = new Image();
  image.src = source;
  await image.decode();
  const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
  const width = Math.round(image.naturalWidth * scale);
  const height = Math.round(image.naturalHeight * scale);
  const bitmap = await createImageBitmap(image, { resizeWidth: width, resizeHeight: height, resizeQuality: 'high' });
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d').drawImage(bitmap, 0, 0);
  return canvas.toDataURL('image/jpeg', 0.82).split(',')[1];
}

async function main() {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const file of fs.readdirSync('/photos')) {
    const source = `data:image/jpeg;base64,${fs.readFileSync(`/photos/${file}`).toString('base64')}`;
    const data = await page.evaluate(convert, { source, maxSide: MAX_SIDE });
    fs.writeFileSync(`/out/${file}`, Buffer.from(data, 'base64'));
  }
  await browser.close();
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
