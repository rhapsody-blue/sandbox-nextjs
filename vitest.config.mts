import { configDefaults, defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  plugins: [tsconfigPaths(), react()],
  test: {
    environment: "jsdom",
    setupFiles: ["./test/setup.ts"],
    globals: true,
    // Keep Pino output out of the test report; tests spy on `logger` instead.
    env: { LOG_LEVEL: "silent" },
    // Playwright specs in e2e/ are run by `playwright test`, not Vitest.
    exclude: [...configDefaults.exclude, "e2e/**"],
    // Use forks pool to avoid undici/threads issues with Node 20
    pool: "forks",
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "html"],
      exclude: [
        "node_modules/",
        "test/",
        "**/*.config.*",
        "**/types.ts",
        "**/*.d.ts",
        "drizzle/",
        ".next/",
      ],
    },
  },
});
