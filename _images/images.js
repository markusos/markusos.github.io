// Make WebP copies of each large JPEG and PNG image in the posts and on the Photos page.
// Then write the list of copies.
const fs = require('fs');
const path = require('path');
const { chromium } = require('@playwright/test');

const SITE = '/site';
// 480 px is for the grid on the Photos page. The text is 680 px wide, so 1400 px is enough for a sharp screen.
// If you change the largest width, also change MAX_COPY_WIDTH in assets/js/photos.js.
const WIDTHS = [480, 720, 1080, 1400];
const MIN_BYTES = 80 * 1024; // The test "large post images have smaller copies" uses the same limit.
const QUALITY = 0.8;
const IMAGE = /(?:!\[[^\]]*\]\(|<img\b[^>]*?\ssrc=["'])(?:\{\{\s*site\.url\s*\}\})?(\/assets\/[^"')\s]+\.(?:png|jpe?g))/g;
const PHOTO = /^\s*-?\s*src:\s*["']?(\/assets\/[^"'\s]+\.(?:png|jpe?g))/gm; // In the entries of the Photos page

function largeImages() {
  const posts = fs.readdirSync(path.join(SITE, '_posts'))
    .map((file) => fs.readFileSync(path.join(SITE, '_posts', file), 'utf8'));
  const folder = path.join(SITE, '_photos');
  const photos = (fs.existsSync(folder) ? fs.readdirSync(folder) : [])
    .map((file) => fs.readFileSync(path.join(SITE, '_photos', file), 'utf8'));
  const urls = [
    ...posts.flatMap((source) => [...source.matchAll(IMAGE)].map((match) => match[1])),
    ...photos.flatMap((source) => [...source.matchAll(PHOTO)].map((match) => match[1])),
  ];
  return [...new Set(urls)].sort().filter((url) => fs.statSync(path.join(SITE, url)).size > MIN_BYTES);
}

// The browser resizes and encodes the image, so the script needs no image library.
async function resize({ source, widths, quality }) {
  const image = new Image();
  image.src = source;
  await image.decode();
  const sizes = widths.filter((width) => width < image.naturalWidth);
  if (sizes.length < widths.length) sizes.push(image.naturalWidth);
  const copies = [];
  for (const width of sizes) {
    const height = Math.round((image.naturalHeight * width) / image.naturalWidth);
    const bitmap = await createImageBitmap(image, { resizeWidth: width, resizeHeight: height, resizeQuality: 'high' });
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    canvas.getContext('2d').drawImage(bitmap, 0, 0);
    copies.push({ width, data: canvas.toDataURL('image/webp', quality).split(',')[1] });
  }
  return copies;
}

async function main() {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const list = {};
  const names = new Set();
  for (const url of largeImages()) {
    const name = path.basename(url, path.extname(url));
    if (names.has(name)) throw new Error(`Two images have the name "${name}". Rename one of them.`);
    names.add(name);
    const file = fs.readFileSync(path.join(SITE, url));
    const type = path.extname(url) === '.png' ? 'png' : 'jpeg';
    const source = `data:image/${type};base64,${file.toString('base64')}`;
    const copies = await page.evaluate(resize, { source, widths: WIDTHS, quality: QUALITY });
    list[url] = copies.map(({ width, data }) => {
      const copy = `${name}-${width}.webp`;
      fs.writeFileSync(`/responsive/${copy}`, Buffer.from(data, 'base64'));
      return `/assets/responsive/${copy} ${width}w`;
    }).join(', ');
    const sizes = copies.map(({ width, data }) => `${width}: ${Math.round((data.length * 0.75) / 1024)} KB`);
    console.log(`${url} ${Math.round(file.length / 1024)} KB -> ${sizes.join(', ')}`);
  }
  const json = `${JSON.stringify(list, null, 2)}\n`;
  fs.writeFileSync('/data/images.json', json);
  await browser.close();

  // Delete the copies that are not in the list, for example those of a deleted image.
  for (const file of fs.readdirSync('/responsive').filter((name) => !json.includes(`/assets/responsive/${name} `))) {
    fs.unlinkSync(`/responsive/${file}`);
    console.log(`Deleted assets/responsive/${file}`);
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
