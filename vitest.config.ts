import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// Unit + component tests (`npm test`). End-to-end browser tests live in e2e/ and run
// with Playwright (`npm run test:e2e`), not here.
export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./vitest.setup.ts"],
    include: ["app/**/*.test.{ts,tsx}"],
    exclude: ["node_modules", ".next", "e2e"],
    restoreMocks: true,
    unstubGlobals: true,
    unstubEnvs: true,
  },
});
