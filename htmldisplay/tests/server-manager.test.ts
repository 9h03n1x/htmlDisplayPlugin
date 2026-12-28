import { once } from "node:events";
import fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { WebSocket } from "ws";
import { ServerManager } from "../src/managers/ServerManager";

describe("ServerManager", () => {
	const server = ServerManager.getInstance();
	let dir: string;

	beforeAll(async () => {
		// The server blocks system folders, and the temporary folder is inside one on macOS.
		dir = fs.mkdtempSync(path.join(import.meta.dirname, "tmp-"));
		await server.start();
	});

	afterAll(() => {
		fs.rmSync(dir, { recursive: true });
	});

	const view = (id: string) => fetch(`${server.getBaseUrl()}/view/${id}`);

	it("keeps the same port when it starts again", async () => {
		const url = server.getBaseUrl();
		await server.start();
		expect(server.getBaseUrl()).toBe(url);
	});

	it("returns 404 for an unknown action", async () => {
		expect((await view("unknown")).status).toBe(404);
	});

	it("serves direct content and adds the client script before the end of the body", async () => {
		server.registerContent("direct", "direct", "<html><body><h1>Hi</h1></body></html>");
		const response = await view("direct");
		expect(response.status).toBe(200);
		expect(await response.text()).toMatch(/<h1>Hi<\/h1>\s*<script>[\s\S]*actionId=direct[\s\S]*<\/script>\s*<\/body>/);
	});

	it("rewrites only relative asset links of a local file", async () => {
		const file = path.join(dir, "page.html");
		fs.writeFileSync(file, '<img src="a.png"><img src="https://example.com/b.png"><a href="#top">Top</a>');
		server.registerContent("file", "file", file);
		const html = await (await view("file")).text();
		expect(html).toContain('src="/static/file/a.png"');
		expect(html).toContain('src="https://example.com/b.png"');
		expect(html).toContain('href="#top"');
	});

	it("refuses a file that does not exist", async () => {
		vi.spyOn(console, "warn").mockImplementation(() => undefined);
		server.registerContent("missing", "file", path.join(dir, "missing.html"));
		expect((await view("missing")).status).toBe(403);
	});

	it("tracks an open window and asks it to close", async () => {
		const changes: [string, boolean][] = [];
		server.onConnectionChange((id, connected) => changes.push([id, connected]));

		const client = new WebSocket(`${server.getBaseUrl().replace("http", "ws")}?actionId=window`);
		const message = once(client, "message");
		await once(client, "open");
		await vi.waitFor(() => {
			expect(server.hasConnection("window")).toBe(true);
		});

		server.closeWindow("window");
		expect(String((await message)[0])).toBe("close");
		expect(server.hasConnection("window")).toBe(false);
		await vi.waitFor(() => {
			expect(changes).toEqual([
				["window", true],
				["window", false]
			]);
		});
	});
});
