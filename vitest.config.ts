import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    projects: [
      { test: { name: "unit", include: ["test/unit/**/*.test.{ts,tsx}"] } },
      {
        // Integration tests start the built server (npm run build) with real temp folders and real git.
        test: { name: "integration", include: ["test/integration/**/*.test.ts"], testTimeout: 30_000 },
      },
      {
        // NFR proofs against the built server (TechSpec 5); not part of the CI gate (TechSpec 4.1), run with test:nfr.
        test: { name: "nfr", include: ["test/nfr/**/*.test.ts"] },
      },
    ],
  },
});
