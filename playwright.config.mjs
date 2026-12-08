import {defineConfig,devices} from '@playwright/test';
export default defineConfig({
  testDir:'./tests',testMatch:'**/*.spec.mjs',workers:2,timeout:30000,
  use:{browserName:'chromium', headless:true, ...(process.env.CHROMIUM_PATH ? {launchOptions:{executablePath:process.env.CHROMIUM_PATH}} : {})},
  projects:[{name:'desktop',use:{viewport:{width:1366,height:900}}},{name:'mobile',use:{...devices['Pixel 7'],defaultBrowserType:'chromium'}}],
  ...(process.env.TEST_URL ? {} : {webServer:{command:'node tests/server.mjs',url:'http://127.0.0.1:8765/freetoolbox/',reuseExistingServer:true}})
});
