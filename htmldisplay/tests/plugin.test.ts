import { execFile } from "node:child_process";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { describe, expect, it, onTestFinished } from "vitest";
import { WebSocketServer, type WebSocket } from "ws";
import { connectAgent } from "./agent-client";
import { getFreePort } from "./free-port";

type Message = {
	event: string;
	context?: string;
	id?: string;
	payload?: {
		image?: string;
		setup?: string;
		result?: { settingsSchema: { properties: Record<string, { description?: string }> } };
	};
};

const PLUGIN_DIR = path.resolve(import.meta.dirname, "../com.nicco-hagedorn.htmldisplay.sdPlugin");
const INFO = {
	application: { font: "", language: "en", platform: "windows", platformVersion: "10", version: "8.0.0" },
	plugin: { uuid: "com.nicco-hagedorn.htmldisplay", version: "1.0.0" },
	devicePixelRatio: 1,
	colors: {},
	devices: [{ id: "device", name: "Test", size: { columns: 5, rows: 3 }, type: 0 }]
};

/** Starts the built plugin, and acts as the Stream Deck software. */
async function startPlugin(globalSettings: object = {}) {
	const deck = new WebSocketServer({ host: "127.0.0.1", port: 0 });
	await once(deck, "listening");
	const { port } = deck.address() as AddressInfo;
	const connected = once(deck, "connection");
	const args = ["-port", String(port), "-pluginUUID", "test", "-registerEvent", "registerPlugin"];
	const plugin = execFile(process.execPath, ["bin/plugin.js", ...args, "-info", JSON.stringify(INFO)], {
		cwd: PLUGIN_DIR
	});
	onTestFinished(() => {
		plugin.kill();
		deck.close();
	});

	const [socket] = (await connected) as [WebSocket];
	const messages: Message[] = [];
	socket.on("message", (data: Buffer) => {
		const message = JSON.parse(data.toString()) as Message & { id?: string };
		messages.push(message);
		if (message.event === "getGlobalSettings") {
			socket.send(
				JSON.stringify({ event: "didReceiveGlobalSettings", id: message.id, payload: { settings: globalSettings } })
			);
		}
	});

	return {
		send(event: string, action: string, settings: object) {
			const payload = { settings, coordinates: { column: 0, row: 0 }, controller: "Keypad", isInMultiAction: false };
			socket.send(
				JSON.stringify({
					event,
					action: `com.nicco-hagedorn.htmldisplay.${action}`,
					context: action,
					device: "device",
					payload
				})
			);
		},
		requestConfigurationContext(action: string, id: string) {
			socket.send(
				JSON.stringify({ event: "getConfigurationContext", action: `com.nicco-hagedorn.htmldisplay.${action}`, id })
			);
		},
		/** Counts the messages that no test received. */
		count: (event: string) => messages.filter((message) => message.event === event).length,
		async receive(event: string): Promise<Message> {
			for (;;) {
				const index = messages.findIndex((message) => message.event === event);
				const [message] = index === -1 ? [] : messages.splice(index, 1);
				if (message) {
					return message;
				}
				await once(socket, "message");
			}
		}
	};
}

describe("built plugin", () => {
	it.each(["show", "markdown"])("sets the key image of the %s action", async (action) => {
		const deck = await startPlugin();
		await deck.receive("registerPlugin");
		deck.send("willAppear", action, {});
		const message = await deck.receive("setImage");
		expect(message.context).toBe(action);
		expect(message.payload?.image).toMatch(/^data:image\/svg\+xml;base64,/);
	});

	it.each([
		["show", "index.html"],
		["markdown", "markdown.html"]
	])("describes all settings of the %s action to AI apps", async (action, settingsPage) => {
		const html = await readFile(path.join(PLUGIN_DIR, "ui", settingsPage), "utf-8");
		const settings = [...html.matchAll(/ setting="(\w+)"/g)]
			.map(([, name]) => name ?? "")
			.filter((name) => !name.startsWith("agent"));
		const deck = await startPlugin();
		await deck.receive("registerPlugin");
		deck.requestConfigurationContext(action, "request-1");

		const { id, payload } = await deck.receive("didReceiveConfigurationContext");
		expect(id).toBe("request-1");
		const properties = payload?.result?.settingsSchema.properties ?? {};
		expect(Object.keys(properties).sort()).toEqual(settings.sort());
		expect(Object.values(properties).every(({ description }) => description)).toBe(true);
	});

	it.each(["show", "markdown"])("shows an alert when the file of the %s action is missing", async (action) => {
		const deck = await startPlugin();
		const settings = { sourceType: "file", filePath: "/does/not/exist" };
		deck.send("willAppear", action, settings);
		await deck.receive("setImage");
		deck.send("keyDown", action, settings);
		expect((await deck.receive("showAlert")).context).toBe(action);
	});

	it("reads the global settings once for each change", async () => {
		const deck = await startPlugin({ agentPort: String(await getFreePort()), agentToken: "secret" });
		deck.send("willAppear", "show", { agentAccess: true, agentName: "build-status" });
		await deck.receive("getGlobalSettings");
		// An endless loop sends the next request immediately.
		await new Promise((resolve) => setTimeout(resolve, 300));
		expect(deck.count("getGlobalSettings")).toBe(0);
	});

	it("shows the page of an agent on the key", async () => {
		const deck = await startPlugin({ agentPort: String(await getFreePort()), agentToken: "secret" });
		const settings = { agentAccess: true, agentName: "build-status" };
		deck.send("willAppear", "show", settings);
		await deck.receive("setImage");
		deck.send("propertyInspectorDidAppear", "show", settings);
		deck.send("didReceiveSettings", "show", settings);
		const status = await deck.receive("sendToPropertyInspector");

		const agent = await connectAgent(status.payload?.setup ?? "");
		await deck.receive("setImage");
		const image = "data:image/png;base64,AAAA";
		const html = `<meta name="sd-preview" content="${image}">`;
		await agent.callTool({ name: "push_html", arguments: { display: "build-status", html } });
		const key = (await deck.receive("setImage")).payload?.image ?? "";
		const svg = Buffer.from(key.split(",")[1] ?? "", "base64").toString();
		expect(svg).toContain(image);
		expect(svg).toContain("<rect");
		await agent.close();
	});
});
