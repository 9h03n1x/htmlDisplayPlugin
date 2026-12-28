import { defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		include: ["tests/**/*.test.ts"],
		// The first Chrome page on a new Windows machine can need more than 10 seconds.
		testTimeout: 60_000,
		hookTimeout: 60_000,
		expect: { poll: { timeout: 30_000 } },
		coverage: { include: ["src/**/*.ts"] }
	}
});
