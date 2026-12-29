// Find accessibility problems with three scanners. Each one has rules that the others do not have.
const fs = require('fs');

const read = (file) => fs.readFileSync(require.resolve(file), 'utf8');

// Each scanner returns a list of { rule, html }. The functions run in the browser.
// They return only problems that the scanner is sure about, not the points that a person must check.
const scanners = {
  axe: {
    script: read('axe-core/axe.min.js'),
    run: async (selector) => {
      const { violations } = await window.axe.run(selector, {
        runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'],
      });
      return violations.flatMap(({ id, nodes }) => nodes.map(({ html }) => ({ rule: id, html })));
    },
  },
  'IBM Equal Access': {
    script: read('accessibility-checker-engine/ace.js'),
    run: async (selector) => {
      const { results } = await new window.ace.Checker().check(document.querySelector(selector), ['IBM_Accessibility']);
      return results
        .filter(({ value: [level, result] }) => level === 'VIOLATION' && result === 'FAIL')
        // This rule rejects each scroll area that can have the focus, but axe requires that focus for the keyboard.
        .filter(({ ruleId, snippet }) => ruleId !== 'element_tabbable_role_valid'
          || !/^<(?:pre|table)\b|^<[^>]* class="(?:katex-display|photo-slides)"/.test(snippet))
        .map(({ ruleId, message, snippet }) => ({ rule: `${ruleId}: ${message}`, html: snippet }));
    },
  },
  'HTML CodeSniffer': {
    script: read('html_codesniffer/build/HTMLCS.js'),
    run: (selector) => new Promise((resolve) => {
      window.HTMLCS.process('WCAG2AA', document.querySelector(selector), () => {
        resolve(window.HTMLCS.getMessages()
          .filter(({ type }) => type === window.HTMLCS.ERROR)
          .map(({ code, msg, element }) => ({ rule: `${code}: ${msg}`, html: element.outerHTML || '' })));
      });
    }),
  },
};

// Scan the part of the page that the selector matches.
async function scan(page, selector = 'html') {
  const problems = [];
  for (const [name, { script, run }] of Object.entries(scanners)) {
    await page.evaluate(script);
    for (const { rule, html } of await page.evaluate(run, selector)) {
      problems.push(`${name}: ${rule}: ${html.slice(0, 160)}`);
    }
  }
  return problems;
}

module.exports = { scan };
