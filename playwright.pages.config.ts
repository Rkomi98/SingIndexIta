import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  testMatch: '**/pages.spec.ts',
  testIgnore: '**/._*',
  use: {
    baseURL: 'http://127.0.0.1:4173',
    launchOptions: { executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH }
  },
  webServer: {
    command: 'npm run preview:pages -- --port 4173',
    url: 'http://127.0.0.1:4173/SingIndexIta/',
    reuseExistingServer: false
  }
});
