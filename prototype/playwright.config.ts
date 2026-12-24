import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir:'./browser', workers:1, retries:0, timeout:30000,
  use:{browserName:'chromium',baseURL:'http://127.0.0.1:4173',permissions:['clipboard-read','clipboard-write']},
  webServer:{command:'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',url:'http://127.0.0.1:4173/modern.html',reuseExistingServer:false,timeout:30000}
});
