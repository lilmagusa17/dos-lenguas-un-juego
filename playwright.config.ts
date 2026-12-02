import { defineConfig } from '@playwright/test';

/**
 * One viewport: a phone. That is where this app is used — scanned off a printed
 * card with the camera, held in one hand, by a family on the living-room floor.
 * A desktop run would test a screen nobody uses.
 *
 * Two servers: the fake Supabase (see e2e/fake-supabase.ts) and the app pointed
 * at it. Nothing here needs a cloud project, an account or a network, so anyone
 * on the team can run the suite on a laptop.
 */
const SUPABASE_PORT = 54321;
const APP_PORT = 3100;

export default defineConfig({
  testDir: './e2e',
  testMatch: /.*\.spec\.ts/,
  fullyParallel: false, // one fake database, shared by the specs
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : [['list']],

  use: {
    baseURL: `http://127.0.0.1:${APP_PORT}`,
    locale: 'es-CO',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },

  projects: [
    {
      name: 'celular',
      use: {
        // A phone-sized viewport, deliberately without Chromium's `isMobile`
        // emulation: that mode moves the visual viewport under the page while
        // scrolling, and a click on a button below the fold lands on whatever
        // was there before the scroll. The layout under test is the same.
        viewport: { width: 412, height: 915 },
        deviceScaleFactor: 2.6,
        hasTouch: true,
        // By default Playwright's own Chromium (`npx playwright install
        // chromium`). On a machine that already has Chrome or Edge, set
        // E2E_CHANNEL=chrome | msedge and nothing has to be downloaded.
        ...(process.env.E2E_CHANNEL ? { channel: process.env.E2E_CHANNEL } : {}),
      },
    },
  ],

  webServer: [
    {
      command: `npx tsx e2e/fake-supabase.ts`,
      url: `http://127.0.0.1:${SUPABASE_PORT}/__test/card/n2-01`,
      reuseExistingServer: !process.env.CI,
      stdout: 'ignore',
      stderr: 'pipe',
      env: { FAKE_SUPABASE_PORT: String(SUPABASE_PORT) },
    },
    {
      command: `npx next dev -p ${APP_PORT}`,
      url: `http://127.0.0.1:${APP_PORT}/c/n2-01`,
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
      stdout: 'ignore',
      stderr: 'pipe',
      env: {
        NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${SUPABASE_PORT}`,
        // Shaped like a JWT because the Supabase client checks that it is one.
        NEXT_PUBLIC_SUPABASE_ANON_KEY:
          'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiJ9.fake-anon-key',
      },
    },
  ],
});
