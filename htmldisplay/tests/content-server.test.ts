import { once } from "node:events";
import { symlink } from "node:fs/promises";
import { get } from "node:http";
import os from "node:os";
import path from "node:path";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { WebSocket } from "ws";
import { ConfiguredPages } from "../src/content/configured-pages";
import { createHtmlPage } from "../src/content/html-page";
import { ContentServer } from "../src/server/content-server";
import { createTempDir } from "./temp-dir";

async function startServer() {
	const pages = new ConfiguredPages();
	const server = new ContentServer(pages);
	await server.start();
	onTestFinished(() => server.stop());
	return { pages, server };
}

async function startFileServer(files: Record<string, string>) {
	const dir = await createTempDir(files);
	const { pages, server } = await startServer();
	pages.setPage("a", createHtmlPage({ sourceType: "file", filePath: path.join(dir, "page.html") }));
	return { dir, url: server.getPageUrl("a") };
}

/** `fetch` normalizes the path and refuses a changed Host header, so these tests send the raw request. */
async function rawStatus(url: string, requestPath: string, headers: Record<string, string> = {}) {
	const { port } = new URL(url);
	return new Promise((resolve, reject) => {
		get({ host: "127.0.0.1", port, path: requestPath, headers }, (response) => {
			response.resume();
			resolve(response.statusCode);
		}).on("error", reject);
	});
}

function openSocket(server: ContentServer, actionId: string, origin?: string): WebSocket {
	const url = new URL(server.getPageUrl(actionId));
	return new WebSocket(`ws://${url.host}/?actionId=${actionId}`, { origin: origin ?? url.origin });
}

describe("page content", () => {
	it("adds the client script before the end of the body", async () => {
		const { pages, server } = await startServer();
		pages.setPage("a", createHtmlPage({ htmlContent: "<body><h1>Hi</h1></body>" }));
		const html = await (await fetch(server.getPageUrl("a"))).text();
		expect(html).toMatch(/<h1>Hi<\/h1><script>[^]*<\/script><\/body>$/);
	});

	it("returns 404 for an unknown action and for a missing file", async () => {
		const { pages, server } = await startServer();
		pages.setPage("missing", createHtmlPage({ sourceType: "file", filePath: "/does/not/exist.html" }));
		expect((await fetch(server.getPageUrl("unknown"))).status).toBe(404);
		expect((await fetch(server.getPageUrl("missing"))).status).toBe(404);
	});
});

describe("untrusted page", () => {
	const page = { readHtml: () => Promise.resolve("<h1>Agent</h1>"), isUntrusted: true };

	it("shows the content only in an isolated frame", async () => {
		const { pages, server } = await startServer();
		pages.setPage("a", page);
		expect(await (await fetch(server.getPageUrl("a"))).text()).not.toContain("Agent");

		const frame = await fetch(new URL("?frame", server.getPageUrl("a")));
		expect(await frame.text()).toBe("<h1>Agent</h1>");
		const policy = frame.headers.get("content-security-policy");
		expect(policy).toMatch(/^sandbox /);
		expect(policy).not.toContain("allow-same-origin");
	});

	it("tells an open window to load new content", async () => {
		const { pages, server } = await startServer();
		pages.setPage("a", page);
		const socket = openSocket(server, "a");
		await once(socket, "open");
		await vi.waitFor(() => {
			expect(server.isWindowOpen("a")).toBe(true);
		});
		const message = once(socket, "message");
		server.reloadWindow("a");
		expect(String((await message)[0])).toBe("reload");
	});
});

describe("assets of a local file", () => {
	it("serves linked files from the folder and its subfolders", async () => {
		const { url } = await startFileServer({
			"page.html": '<link href="css/a.css">',
			"css/a.css": "b{}",
			"my image.svg": "<svg/>"
		});
		const css = await fetch(new URL("css/a.css", url));
		expect(css.status).toBe(200);
		expect(css.headers.get("content-type")).toContain("text/css");
		expect(await css.text()).toBe("b{}");
		expect((await fetch(new URL("my image.svg", url))).status).toBe(200);
	});

	it("adds the final slash that relative links need", async () => {
		const { url } = await startFileServer({ "page.html": "x" });
		expect((await fetch(url.slice(0, -1))).url).toBe(url);
	});

	it.each(["../secret.txt", "..%2Fsecret.txt", "css/..%2F..%2Fsecret.txt", "..%5Csecret.txt", "none.css", "css"])(
		"refuses %s",
		async (asset) => {
			const { dir } = await startFileServer({ "secret.txt": "s", "site/page.html": "x", "site/css/a.css": "" });
			const { pages, server } = await startServer();
			pages.setPage("a", createHtmlPage({ sourceType: "file", filePath: path.join(dir, "site/page.html") }));
			expect(await rawStatus(server.getPageUrl("a"), `/view/a/${asset}`)).toBe(404);
		}
	);

	it.skipIf(process.platform === "win32")("refuses a symbolic link that leaves the folder", async () => {
		const outside = await createTempDir({ "secret.txt": "s" });
		const { dir, url } = await startFileServer({ "page.html": "x" });
		await symlink(path.join(outside, "secret.txt"), path.join(dir, "link.txt"));
		expect((await fetch(new URL("link.txt", url))).status).toBe(404);
	});
});

describe("network protection", () => {
	const external = Object.values(os.networkInterfaces())
		.flat()
		.find((address) => address?.family === "IPv4" && !address.internal);

	it.runIf(external)("does not listen on a network address", async () => {
		const { server } = await startServer();
		const { port } = new URL(server.getPageUrl("a"));
		await expect(fetch(`http://${external?.address}:${port}/`)).rejects.toThrow();
	});

	it.each<Record<string, string>>([{ host: "evil.example" }, { origin: "https://evil.example" }])(
		"refuses a request with %j",
		async (headers) => {
			const { url } = await startFileServer({ "page.html": "x" });
			expect(await rawStatus(url, "/view/a/")).toBe(200);
			expect(await rawStatus(url, "/view/a/", headers)).toBe(403);
		}
	);

	it("refuses a socket from another web page", async () => {
		const { server } = await startServer();
		const [error] = (await once(openSocket(server, "a", "https://evil.example"), "error")) as [Error];
		expect(error.message).toContain("401");
		expect(server.isWindowOpen("a")).toBe(false);
	});
});

describe("start", () => {
	it("starts once and keeps its port", async () => {
		const { server } = await startServer();
		const url = server.getPageUrl("a");
		await Promise.all([server.start(), server.start()]);
		expect(server.getPageUrl("a")).toBe(url);
	});
});

describe("windows", () => {
	it("asks an open window to close and reports both changes", async () => {
		const { server } = await startServer();
		const listener = vi.fn();
		server.onConnectionChange(listener);
		const socket = openSocket(server, "a");
		const message = once(socket, "message");
		await vi.waitFor(() => {
			expect(server.isWindowOpen("a")).toBe(true);
		});
		server.closeWindow("a");
		expect(String((await message)[0])).toBe("close");
		await vi.waitFor(() => {
			expect(listener.mock.calls).toEqual([
				["a", true],
				["a", false]
			]);
		});
	});

	it("stays open when a page loads again", async () => {
		const { server } = await startServer();
		const listener = vi.fn();
		server.onConnectionChange(listener);
		const before = openSocket(server, "a");
		await once(before, "open");
		const after = openSocket(server, "a");
		await once(after, "open");
		before.close();
		await once(before, "close");
		expect(server.isWindowOpen("a")).toBe(true);
		expect(listener).toHaveBeenCalledTimes(1);
	});
});
