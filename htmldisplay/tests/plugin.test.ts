import { execFile } from "node:child_process";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { describe, expect, it, onTestFinished } from "vitest";
import { WebSocketServer, type WebSocket } from "ws";

type Message = { event: string; context?: string; payload?: { image?: string } };

const PLUGIN_DIR = path.resolve(import.meta.dirname, "../com.nicco-hagedorn.htmldisplay.sdPlugin");
const INFO = {
	application: { font: "", language: "en", platform: "windows", platformVersion: "10", version: "7.1.0" },
	plugin: { uuid: "com.nicco-hagedorn.htmldisplay", version: "1.0.0" },
	devicePixelRatio: 1,
	colors: {},
	devices: [{ id: "device", name: "Test", size: { columns: 5, rows: 3 }, type: 0 }]
};

/** Starts the built plugin, and acts as the Stream Deck software. */
async function startPlugin() {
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
	socket.on("message", (data: Buffer) => messages.push(JSON.parse(data.toString()) as Message));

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

	it.each(["show", "markdown"])("shows an alert when the file of the %s action is missing", async (action) => {
		const deck = await startPlugin();
		const settings = { sourceType: "file", filePath: "/does/not/exist" };
		deck.send("willAppear", action, settings);
		await deck.receive("setImage");
		deck.send("keyDown", action, settings);
		expect((await deck.receive("showAlert")).context).toBe(action);
	});
});
