import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const path = (p: string) => fileURLToPath(new URL(p, import.meta.url));
const shared = {
  resolve: { alias: { "@": path("./src"), "server-only": path("./tests/empty.ts") } },
};

export default defineConfig({
  test: {
    projects: [
      { ...shared, test: { name: "unit", include: ["tests/unit/**/*.test.ts"], setupFiles: ["tests/setup.ts"], testTimeout: 30_000 } },
      { ...shared, test: { name: "firestore", include: ["tests/firestore/**/*.test.ts", "tests/unit/accounts.test.ts"], setupFiles: ["tests/firestore/setup.ts"], testTimeout: 60_000 } },
      { ...shared, test: { name: "chain", include: ["tests/chain/**/*.test.ts"], testTimeout: 180_000, hookTimeout: 160_000 } },
    ],
  },
});
