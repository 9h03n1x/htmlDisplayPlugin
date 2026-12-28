import { describe, expect, it, vi } from "vitest";
import { AgentDisplays } from "../src/agent/agent-displays";

const CONFIGURED = { readHtml: () => Promise.resolve("configured") };

function createDisplays() {
	const displays = new AgentDisplays();
	displays.setPage("a", CONFIGURED);
	displays.register("a", "Build Status");
	return displays;
}

describe("AgentDisplays", () => {
	it("shows the pushed page until a clear, also when the key appears again", async () => {
		const displays = createDisplays();
		displays.push("Build Status", "pushed");
		displays.setPage("a", CONFIGURED);
		displays.register("a", "Build Status");
		expect(await displays.getPage("a")?.readHtml()).toBe("pushed");
		expect(displays.getPage("a")?.isUntrusted).toBe(true);
		displays.clear("Build Status");
		expect(displays.getPage("a")).toBe(CONFIGURED);
	});

	it("ignores the case and the outer spaces of a name", () => {
		const displays = createDisplays();
		displays.push(" build status ", "pushed");
		expect(displays.getPage("a")).not.toBe(CONFIGURED);
	});

	it("lists the available names when a name is wrong", () => {
		expect(() => {
			createDisplays().push("other", "x");
		}).toThrow("Available displays: Build Status");
	});

	it("tells the agent what the user must do when no key is available", () => {
		expect(() => {
			new AgentDisplays().push("other", "x");
		}).toThrow("Ask the user");
	});

	it("refuses the name of a visible key, but not of a hidden key", () => {
		const displays = createDisplays();
		expect(displays.register("b", "build status")).toBe(false);
		displays.hide("a");
		expect(displays.register("b", "build status")).toBe(true);
		expect(displays.getNames()).toEqual(["build status"]);
	});

	it("removes the pushed page when the user refuses agents", () => {
		const displays = createDisplays();
		const listener = vi.fn();
		displays.onChange(listener);
		displays.push("Build Status", "pushed");
		displays.unregister("a");
		expect(displays.getPage("a")).toBe(CONFIGURED);
		expect(displays.getNames()).toEqual([]);
		expect(listener.mock.calls).toEqual([
			["a", "pushed"],
			["a", "cleared"]
		]);
	});

	it("marks a push as new until the user sees it", () => {
		const displays = createDisplays();
		displays.push("Build Status", "pushed");
		expect(displays.isUnseen("a")).toBe(true);
		displays.markSeen("a");
		expect(displays.isUnseen("a")).toBe(false);
	});
});
