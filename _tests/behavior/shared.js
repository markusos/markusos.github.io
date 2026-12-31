// Values that more than one of the behavior tests use.
const { posts } = require('../site');

const VIEWPORTS = {
  phone: { width: 390, height: 844 },
  desktop: { width: 1280, height: 900 },
};
const LIGHT = 'rgb(253, 253, 253)';
const DARK = 'rgb(30, 30, 30)';
const mathPost = posts.find((post) => post.html.includes('/dist/katex.min.js'));

module.exports = { VIEWPORTS, LIGHT, DARK, mathPost };
