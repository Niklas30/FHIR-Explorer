import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:3219";
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;

export default defineConfig({
  testDir: "./e2e",
  use: {
    baseURL,
    browserName: "chromium",
    locale: "en-US",
    launchOptions: executablePath ? { executablePath } : undefined,
  },
  webServer: {
    command: "npm run start -- --hostname 127.0.0.1 --port 3219",
    url: baseURL,
    timeout: 60_000,
  },
});
