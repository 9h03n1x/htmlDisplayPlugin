import open, { openApp } from "open";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { openWindow, parseSize } from "../src/window/open-window";

vi.mock("open", () => ({
	default: vi.fn(),
	openApp: vi.fn(),
	apps: { chrome: "chrome", edge: "msedge" }
}));

const URL = "http://127.0.0.1:1/view/a/";

describe("openWindow", () => {
	beforeEach(() => {
		vi.stubGlobal("process", { ...process, platform: "win32" });
	});

	afterEach(() => {
		vi.unstubAllGlobals();
		vi.resetAllMocks();
	});

	it("opens a popup of the configured size in Chrome or Edge", async () => {
		await openWindow(URL, { windowWidth: "300", windowHeight: "200" });
		expect(openApp).toHaveBeenCalledWith(["chrome", "msedge"], {
			arguments: [`--app=${URL}`, "--window-size=300,200"]
		});
		expect(open).not.toHaveBeenCalled();
	});

	it("falls back to the default browser", async () => {
		vi.mocked(openApp).mockRejectedValue(new Error("not found"));
		await openWindow(URL, {});
		expect(open).toHaveBeenCalledWith(URL);
	});

	it.each([
		["win32", "browser"],
		["darwin", "popup"]
	] as const)("uses the default browser on %s in %s mode", async (platform, windowMode) => {
		vi.stubGlobal("process", { ...process, platform });
		await openWindow(URL, { windowMode });
		expect(open).toHaveBeenCalledWith(URL);
		expect(openApp).not.toHaveBeenCalled();
	});
});

describe("parseSize", () => {
	it.each([undefined, "", "text", "0", "-5"])("uses the default size for %j", (value) => {
		expect(parseSize(value, 800)).toBe(800);
	});
});
