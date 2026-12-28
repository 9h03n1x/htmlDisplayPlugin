import { once } from "node:events";
import { beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { WebSocket } from "ws";
import { HtmlAction } from "../src/actions/html-action";
import { AgentAccess } from "../src/agent/agent-access";
import { AgentDisplays } from "../src/agent/agent-displays";
import { createAgentTools } from "../src/agent/agent-tools";
import { ContentServer } from "../src/server/content-server";
import { openWindow } from "../src/window/open-window";
import { getFreePort } from "./free-port";

vi.mock(import("../src/window/open-window"), async (importOriginal) => ({
	...(await importOriginal()),
	openWindow: vi.fn(() => Promise.resolve())
}));

type AppearEvent = Parameters<HtmlAction["onWillAppear"]>[0];

async function createAction(settings: AppearEvent["payload"]["settings"]) {
	const displays = new AgentDisplays();
	const server = new ContentServer(displays);
	const global = { agentPort: String(await getFreePort()), agentToken: "secret" };
	const access = new AgentAccess({
		createTools: () => createAgentTools(displays, "1.0.0"),
		loadSettings: () => Promise.resolve(global),
		saveSettings: () => Promise.resolve(),
		onError: vi.fn()
	});
	onTestFinished(async () => {
		await access.update(false);
		await server.stop();
	});
	const action = new HtmlAction(server, displays, access);
	// The SDK creates its events itself, so the test supplies only the fields that the action reads.
	const event: unknown = { action: { id: "a" }, payload: { settings } };
	await action.onWillAppear(event as AppearEvent);
	return { action, displays, server };
}

describe("changed settings", () => {
	it("loads the new content in an open window", async () => {
		const { action, server } = await createAction({ htmlContent: "old" });
		await server.start();
		const url = server.getPageUrl("a");
		const socket = new WebSocket(`ws://${new URL(url).host}/?actionId=a`);
		await once(socket, "open");
		await vi.waitFor(() => {
			expect(server.isWindowOpen("a")).toBe(true);
		});

		const message = once(socket, "message");
		const event: unknown = { action: { id: "a" }, payload: { settings: { htmlContent: "new" } } };
		await action.onDidReceiveSettings(event as Parameters<HtmlAction["onDidReceiveSettings"]>[0]);
		expect(String((await message)[0])).toBe("reload");
		expect(await (await fetch(url)).text()).toContain("new");
	});
});

describe("push to a key", () => {
	beforeEach(() => {
		vi.mocked(openWindow).mockClear();
	});

	it("opens one window for two fast pushes when the key permits it", async () => {
		const { displays } = await createAction({ agentAccess: true, agentName: "x", agentOpensWindow: true });
		displays.push("x", "1");
		displays.push("x", "2");
		await vi.waitFor(() => {
			expect(openWindow).toHaveBeenCalled();
		});
		await new Promise((resolve) => setTimeout(resolve, 50));
		expect(openWindow).toHaveBeenCalledOnce();
	});

	it("opens no window by default", async () => {
		const { displays } = await createAction({ agentAccess: true, agentName: "x" });
		displays.push("x", "1");
		await new Promise((resolve) => setTimeout(resolve, 50));
		expect(openWindow).not.toHaveBeenCalled();
		expect(displays.isUnseen("a")).toBe(true);
	});

	it.each([{}, { agentName: "x" }, { agentAccess: true }, { agentAccess: true, agentName: " " }])(
		"does not accept agents with the settings %o",
		async (settings) => {
			expect((await createAction(settings)).displays.getNames()).toEqual([]);
		}
	);
});
