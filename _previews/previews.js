// Draw a 1200 x 630 card for each post: the title, and the first image of the post if it has one.
// Draw one more card that all other pages share.
// Make a thumbnail of the same image for the lists of posts.
// A post can select another image with "preview_photo" in its front matter.
const fs = require('fs');
const path = require('path');
const { chromium } = require('@playwright/test');
const yaml = require('yaml');

const SITE = '/site';
const TYPES = { '.png': 'png', '.gif': 'gif', '.jpg': 'jpeg', '.jpeg': 'jpeg' };
const THUMBNAIL = { width: 480, height: 320, quality: 0.8 }; // Lists show it at 240 px, so 480 px is enough for a sharp screen.

const escape = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;');

// Find Markdown and HTML images, with or without {{site.url}} before the path.
const IMAGE = /(?:!\[[^\]]*\]\(|<img\b[^>]*?\ssrc=["'])(?:\{\{\s*site\.url\s*\}\})?(\/assets\/[^"')\s]+\.(?:png|gif|jpe?g))/g;

function readPost(file) {
  const source = fs.readFileSync(path.join(SITE, '_posts', file), 'utf8');
  const parts = source.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!parts) throw new Error('The post must start with front matter between two "---" lines.');
  const [, frontMatter, body] = parts;
  const { title, categories, preview_photo: photo } = yaml.parse(frontMatter);
  const topic = [categories].flat()[0];
  if (!title || !topic) throw new Error('The front matter must have "title" and "categories".');
  const image = photo || [...body.matchAll(IMAGE)].map((match) => match[1])[0];
  if (image && !TYPES[path.extname(image)]) throw new Error(`The image ${image} must be a PNG, GIF or JPEG file.`);
  if (image && !fs.existsSync(path.join(SITE, image))) throw new Error(`The image ${image} does not exist.`);
  return {
    slug: file.replace(/^\d{4}-\d{2}-\d{2}-/, '').replace(/\.\w+$/, ''),
    title: String(title),
    topic: String(topic),
    image,
  };
}

function imageTag(url) {
  const type = TYPES[path.extname(url)];
  const data = fs.readFileSync(path.join(SITE, url)).toString('base64');
  return `<img class="${type}" src="data:image/${type};base64,${data}">`;
}

// The browser draws the thumbnail. A photo fills it, and other images fit inside it with a margin.
function thumbnail({ width, height, quality }) {
  const image = document.querySelector('.panel img');
  if (!image) return null;
  const scales = [width / image.naturalWidth, height / image.naturalHeight];
  const scale = image.className === 'jpeg' ? Math.max(...scales) : Math.min(...scales) * 0.92;
  const [w, h] = [image.naturalWidth * scale, image.naturalHeight * scale];
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
  return canvas.toDataURL('image/webp', quality).split(',')[1];
}

// The card for all pages that are not posts. _config.yml has its address.
const SITE_CARD = {
  slug: 'site-card',
  title: 'Markus Östberg',
  topic: 'Principal Data Engineer',
  site: 'ostberg.dev',
  image: '/assets/me.jpeg',
};

const card = ({ title, topic, image, site = 'Markus Östberg · ostberg.dev' }) => `<!DOCTYPE html>
<style>
  * { box-sizing: border-box; margin: 0; }
  body { display: flex; width: 1200px; height: 630px; background: #fdfdfd; color: #111;
    font-family: Helvetica, Arial, sans-serif; border-top: 14px solid #337ab7; }
  .text { flex: 1; min-width: 0; display: flex; flex-direction: column; padding: 56px 56px 52px 64px; }
  .topic { color: #337ab7; font-size: 28px; font-weight: bold; text-transform: capitalize; }
  h1 { margin: auto 0; font-size: 68px; line-height: 1.15; text-wrap: balance; }
  h1 span { white-space: nowrap; }
  .site { font-size: 28px; color: #555; }
  .panel { width: 520px; height: 100%; background: #eef3f8; display: flex; align-items: center; justify-content: center; }
  .panel img, .panel canvas { width: 100%; height: 100%; object-fit: contain; padding: 32px; }
  .panel .jpeg { object-fit: cover; padding: 0; }
</style>
<div class="text">
  <p class="topic">${escape(topic)}</p>
  <h1>${title.split(' ').map((word) => `<span>${escape(word)}</span>`).join(' ')}</h1>
  <p class="site">${escape(site)}</p>
</div>
${image ? `<div class="panel">${imageTag(image)}</div>` : ''}`;

// Delete the files that this run did not make, for example those of a deleted post.
function deleteOldFiles(folder, names) {
  for (const file of fs.readdirSync(folder).filter((name) => !names.includes(name))) {
    fs.unlinkSync(path.join(folder, file));
    console.log(`Deleted assets${folder}/${file}`);
  }
}

async function main() {
  // Read all posts first, so that an error stops the script before it writes a card.
  const files = fs.readdirSync(path.join(SITE, '_posts')).filter((file) => /\.(?:md|markdown)$/.test(file)).sort();
  const posts = files.map((file) => {
    try {
      return readPost(file);
    } catch (error) {
      throw new Error(`_posts/${file}: ${error.message}`);
    }
  });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  const cards = [...posts, SITE_CARD];
  for (const item of cards) {
    await page.setContent(card(item), { waitUntil: 'load' });
    await page.evaluate(() => Promise.all([...document.images].map((image) => image.decode())));
    // Make no thumbnail of the site card. A post without its own image would show it in the lists.
    const small = item !== SITE_CARD && await page.evaluate(thumbnail, THUMBNAIL);
    if (small) fs.writeFileSync(`/thumbnails/${item.slug}.webp`, Buffer.from(small, 'base64'));
    await page.evaluate(() => {
      const images = [...document.images];
      // A canvas shows the first frame of an animation, so each run gives the same card.
      for (const image of images.filter((item) => item.className === 'gif')) {
        const canvas = document.createElement('canvas');
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        canvas.getContext('2d').drawImage(image, 0, 0);
        image.replaceWith(canvas);
      }
      // Make a long title smaller until it fits.
      const title = document.querySelector('h1');
      for (let size = 68; size > 32; size -= 2) {
        title.style.fontSize = `${size}px`;
        if (title.offsetHeight <= 330 && title.scrollWidth <= title.clientWidth) break;
      }
    });
    await page.screenshot({ path: `/previews/${item.slug}.jpg`, type: 'jpeg', quality: 85 });
    console.log(`assets/previews/${item.slug}.jpg`);
  }
  await browser.close();
  deleteOldFiles('/previews', cards.map(({ slug }) => `${slug}.jpg`));
  deleteOldFiles('/thumbnails', posts.filter(({ image }) => image).map(({ slug }) => `${slug}.webp`));
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
