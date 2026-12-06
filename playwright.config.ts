import { defineConfig, devices } from "@playwright/test";

// The app is used on a phone at the edge of the mat, so the e2e run uses a phone viewport.
// PW_CHROME_PATH lets a machine with a system Chrome skip the Playwright browser download.
const executablePath = process.env.PW_CHROME_PATH;

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: "http://localhost:4173",
    ...devices["Pixel 7"],
    ...(executablePath ? { launchOptions: { executablePath } } : {}),
  },
  webServer: {
    command: "npx vite preview --port 4173 --strictPort",
    url: "http://localhost:4173",
    reuseExistingServer: !process.env.CI,
  },
});
