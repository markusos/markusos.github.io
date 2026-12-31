const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: '.',
  outputDir: '/results',
  fullyParallel: true,
  forbidOnly: true,
  reporter: [['list', { printSteps: false }], ...(process.env.CHECK_LINKS ? [['./links-reporter.js']] : [])],
  use: { baseURL: 'http://127.0.0.1:4010', screenshot: 'only-on-failure', trace: 'off' },
  webServer: { command: 'node server.js', url: 'http://127.0.0.1:4010', reuseExistingServer: false },
  projects: [
    { name: 'files', testMatch: 'files.spec.js' },
    { name: 'pages', testMatch: 'pages.spec.js', use: { browserName: 'chromium' } },
    ...['chromium', 'firefox', 'webkit'].map((browserName) => ({
      name: browserName,
      testMatch: 'behavior/*.spec.js',
      use: { browserName },
    })),
    // Other sites can be slow or offline, so a normal test run does not depend on them.
    ...(process.env.CHECK_LINKS ? [{ name: 'links', testMatch: 'links.spec.js' }] : []),
  ],
});
