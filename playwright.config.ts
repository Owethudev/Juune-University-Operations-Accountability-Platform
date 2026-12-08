import { defineConfig, devices } from "@playwright/test";

const frontend = "http://127.0.0.1:4173";
const backend = "http://127.0.0.1:4100";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  use: {
    baseURL: frontend,
    trace: "retain-on-failure",
    ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
      ? { launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE } }
      : {}),
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: [
    {
      command: "npm run start --workspace backend",
      env: { DEMO_MODE: "true", PORT: "4100", CORS_ALLOWED_ORIGINS: frontend },
      url: `${backend}/api/v1/health`,
    },
    {
      command: "npm run build --workspace frontend && npm run preview --workspace frontend -- --host 127.0.0.1 --port 4173 --strictPort",
      env: { VITE_API_BASE_URL: `${backend}/api/v1`, VITE_DEMO_MODE: "false" },
      url: frontend,
    },
  ],
});
