import path from "node:path";
import { defineConfig } from "vitest/config";

const stub = (name: string) => path.resolve(__dirname, "test/stubs", name);

export default defineConfig({
  test: {
    include: ["test/**/*.test.ts", "test/**/*.test.tsx"],
    environment: "node",
    testTimeout: 60000,
    pool: "forks",
  },
  resolve: {
    alias: {
      "next/navigation": stub("next-navigation.ts"),
      "next/cache": stub("next-cache.ts"),
    },
  },
  esbuild: { jsx: "automatic" },
});
