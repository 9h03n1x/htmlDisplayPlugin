import { once } from "node:events";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { chromium, type Browser, type Page } from "playwright-core";
import { afterAll, beforeAll, describe, expect, it, onTestFinished } from "vitest";
import { WebSocketServer } from "ws";

type Message = { event: string; payload?: unknown };

const UI_DIR = path.resolve(import.meta.dirname, "../com.nicco-hagedorn.htmldisplay.sdPlugin/ui");
const GROUPS = ["directInputGroup", "fileInputGroup", "popupSizeGroup"];

let browser: Browser;

beforeAll(async () => {
	browser = await chromium.launch({ channel: "chrome", chromiumSandbox: false });
});

afterAll(async () => {
	await browser.close();
});

/** Opens a settings page, and acts as the Stream Deck software. */
async function openSettings(name: string, settings: object) {
	const deck = new WebSocketServer({ host: "127.0.0.1", port: 0 });
	await once(deck, "listening");
	const messages: Message[] = [];
	const actionInfo = { action: "action", context: "context", device: "device", payload: { settings } };
	deck.on("connection", (socket) => {
		socket.on("message", (data: Buffer) => {
			const message = JSON.parse(data.toString()) as Message;
			messages.push(message);
			if (message.event === "getSettings") {
				socket.send(JSON.stringify({ event: "didReceiveSettings", ...actionInfo }));
			}
		});
	});

	const page = await browser.newPage();
	onTestFinished(async () => {
		await page.close();
		deck.close();
	});
	const requests: string[] = [];
	page.on("request", (request) => requests.push(request.url()));
	await page.goto(pathToFileURL(path.join(UI_DIR, name)).href);
	const { port } = deck.address() as AddressInfo;
	await page.evaluate(
		`connectElgatoStreamDeckSocket(${port}, "id", "register", "{}", ${JSON.stringify(JSON.stringify(actionInfo))})`
	);
	const sendToPage = (payload: object): void => {
		for (const socket of deck.clients) {
			socket.send(JSON.stringify({ ...actionInfo, event: "sendToPropertyInspector", payload }));
		}
	};
	return { page, messages, requests, sendToPage };
}

async function visibleGroups(page: Page): Promise<string[]> {
	const states = await Promise.all(GROUPS.map((id) => page.locator(`#${id}`).isVisible()));
	return GROUPS.filter((_id, index) => states[index]);
}

describe.each(["index.html", "markdown.html"])("settings page %s", (name) => {
	it("loads without internet access", async () => {
		const { requests } = await openSettings(name, {});
		expect(requests.filter((url) => !url.startsWith("file:"))).toEqual([]);
	});

	it("shows the fields for the stored settings and for each change", async () => {
		const { page } = await openSettings(name, { sourceType: "file", windowMode: "browser" });
		await expect.poll(() => visibleGroups(page)).toEqual(["fileInputGroup"]);
		await page.locator("[setting=sourceType] select").selectOption("direct");
		await page.locator("[setting=windowMode] select").selectOption("popup");
		await expect.poll(() => visibleGroups(page)).toEqual(["directInputGroup", "popupSizeGroup"]);
	});

	it("asks the plugin to refresh the preview", async () => {
		const { page, messages } = await openSettings(name, {});
		await page.locator("#refreshPreview").click();
		await expect
			.poll(() => messages)
			.toContainEqual(expect.objectContaining({ event: "sendToPlugin", payload: { event: "refreshPreview" } }));
	});
});

describe("agent settings", () => {
	it("shows the status and copies the setup text only when the user allows agents", async () => {
		const { page, messages, sendToPage } = await openSettings("index.html", {});
		// A change before the settings arrive is lost, so wait for the fields.
		await expect.poll(() => visibleGroups(page)).toContain("directInputGroup");
		const group = page.locator("#agentGroup");
		expect(await group.isVisible()).toBe(false);
		await page.getByText("Allow AI agents").click();
		await expect.poll(() => group.isVisible()).toBe(true);
		await expect
			.poll(() => messages)
			.toContainEqual(expect.objectContaining({ event: "setSettings", payload: { agentAccess: true } }));

		const copied = page.evaluate(
			`new Promise((resolve) => document.addEventListener("copy", () => resolve(document.activeElement.value)))`
		);
		sendToPage({ event: "agentStatus", message: "Ready.", setup: "setup text" });
		await expect.poll(() => page.locator("#agentStatus").textContent()).toBe("Ready.");
		await page.locator("#copyAgentSetup").click();
		expect(await copied).toBe("setup text");

		await page.locator("#replaceAgentToken").click();
		await expect
			.poll(() => messages)
			.toContainEqual(expect.objectContaining({ event: "sendToPlugin", payload: { event: "replaceAgentToken" } }));
	});
});
