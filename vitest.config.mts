import { defineConfig } from "vitest/config";

export default defineConfig({
  esbuild: {
    // tsconfig uses "jsx": "preserve" for Next.js; tests need compiled JSX.
    jsx: "automatic",
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./vitest.setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    css: false,
  },
});
