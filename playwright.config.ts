import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests/browser',
  use: { baseURL: 'http://127.0.0.1:3100', headless: true },
  webServer: { command: 'npm run dev', url: 'http://127.0.0.1:3100/api/health', env: { PORT: '3100' }, reuseExistingServer: false },
});
