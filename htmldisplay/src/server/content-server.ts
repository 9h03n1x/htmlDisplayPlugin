import { realpath } from "node:fs/promises";
import { createServer, type IncomingMessage, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import express, { type Response } from "express";
import { WebSocketServer, type WebSocket } from "ws";
import type { Page, PageProvider } from "../content/page";
import { createFrameWindow, injectClientScript } from "./client-script";

const HOST = "127.0.0.1";

/** Gives an untrusted page an origin of its own, so that it cannot read other pages of this server. */
const UNTRUSTED_PAGE_POLICY = "sandbox allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox";

type ConnectionListener = (actionId: string, isOpen: boolean) => void;

/**
 * Serves the pages to local windows, and tracks which windows are open.
 */
export class ContentServer {
	private readonly app = express();
	private readonly windows = new Map<string, Set<WebSocket>>();
	private readonly listeners: ConnectionListener[] = [];
	private startup: Promise<Server> | undefined;
	private port = 0;

	public constructor(private readonly pages: PageProvider) {
		this.app.disable("x-powered-by");
		this.app.use((req, res, next) => {
			if (this.isLocalRequest(req)) {
				next();
			} else {
				res.status(403).send("Access denied.");
			}
		});
		this.setupRoutes();
	}

	/**
	 * Starts the server once on a free port. After a failure, the caller can try again.
	 */
	public async start(): Promise<void> {
		this.startup ??= this.listen();
		try {
			await this.startup;
		} catch (error) {
			this.startup = undefined;
			throw error;
		}
	}

	public async stop(): Promise<void> {
		const server = await this.startup;
		this.startup = undefined;
		for (const socket of [...this.windows.values()].flatMap((sockets) => [...sockets])) {
			socket.terminate();
		}
		await new Promise<void>((resolve) => {
			if (!server) {
				resolve();
				return;
			}
			server.close(() => {
				resolve();
			});
			server.closeAllConnections();
		});
	}

	public getPageUrl(actionId: string): string {
		return `http://${HOST}:${this.port}/view/${encodeURIComponent(actionId)}/`;
	}

	public isWindowOpen(actionId: string): boolean {
		return this.windows.has(actionId);
	}

	public closeWindow(actionId: string): void {
		for (const socket of this.windows.get(actionId) ?? []) {
			socket.send("close");
			socket.close();
		}
	}

	/** Loads the page again in its open windows. */
	public reloadWindow(actionId: string): void {
		for (const socket of this.windows.get(actionId) ?? []) {
			socket.send("reload");
		}
	}

	public onConnectionChange(listener: ConnectionListener): void {
		this.listeners.push(listener);
	}

	private listen(): Promise<Server> {
		return new Promise((resolve, reject) => {
			const server = createServer(this.app);
			server.once("error", reject);
			server.listen(0, HOST, () => {
				server.off("error", reject);
				this.port = (server.address() as AddressInfo).port;
				this.acceptWindows(server);
				resolve(server);
			});
		});
	}

	private acceptWindows(server: Server): void {
		const sockets = new WebSocketServer({
			server,
			verifyClient: ({ req }: { req: IncomingMessage }) => this.isLocalRequest(req)
		});
		sockets.on("connection", (socket, req) => {
			const actionId = new URL(req.url ?? "/", `http://${HOST}`).searchParams.get("actionId");
			if (actionId) {
				this.trackWindow(actionId, socket);
			} else {
				socket.close();
			}
		});
	}

	private trackWindow(actionId: string, socket: WebSocket): void {
		// A page that loads again connects before the old connection ends, so one action can have several sockets.
		const sockets = this.windows.get(actionId) ?? new Set<WebSocket>();
		this.windows.set(actionId, sockets.add(socket));
		if (sockets.size === 1) {
			this.notify(actionId, true);
		}

		socket.on("error", () => {
			socket.terminate();
		});
		socket.on("close", () => {
			sockets.delete(socket);
			if (sockets.size === 0) {
				this.windows.delete(actionId);
				this.notify(actionId, false);
			}
		});
	}

	private notify(actionId: string, isOpen: boolean): void {
		for (const listener of this.listeners) {
			listener(actionId, isOpen);
		}
	}

	/**
	 * Refuses requests from other web pages. The Host check also stops DNS rebinding.
	 */
	private isLocalRequest({ headers }: IncomingMessage): boolean {
		const hosts = [`${HOST}:${this.port}`, `localhost:${this.port}`];
		const isLocalHost = hosts.includes(headers.host ?? "");
		const isLocalOrigin = headers.origin === undefined || hosts.some((host) => headers.origin === `http://${host}`);
		return isLocalHost && isLocalOrigin;
	}

	private setupRoutes(): void {
		// The final slash makes the browser resolve relative links to the asset route.
		this.app.get("/view/:actionId", (req, res, next) => {
			if (req.path.endsWith("/")) {
				next();
			} else {
				res.redirect(`/view/${encodeURIComponent(req.params.actionId)}/`);
			}
		});

		this.app.get("/view/:actionId/", async (req, res) => {
			const { actionId } = req.params;
			const page = this.pages.getPage(actionId);
			if (!page) {
				res.status(404).send("Action not found.");
				return;
			}
			const isFrame = "frame" in req.query;
			res.set("Cache-Control", "no-store").type("html");
			if (page.isUntrusted && !isFrame) {
				res.send(createFrameWindow(actionId));
				return;
			}
			try {
				const html = await page.readHtml();
				if (page.isUntrusted) {
					res.set("Content-Security-Policy", UNTRUSTED_PAGE_POLICY);
				}
				res.send(isFrame ? html : injectClientScript(html, actionId));
			} catch {
				res.status(404).send("The content is not available. Check the selected file.");
			}
		});

		this.app.get<{ actionId: string; asset: string[] }>("/view/:actionId/*asset", async (req, res) => {
			const page = this.pages.getPage(req.params.actionId);
			await sendAsset(res, page, req.params.asset);
		});
	}
}

async function sendAsset(res: Response, page: Page | undefined, segments: string[]): Promise<void> {
	const file = page?.assetDir && (await resolveInside(page.assetDir, segments));
	if (!file) {
		res.status(404).send("File not found.");
		return;
	}
	res.set("Cache-Control", "no-store").sendFile(file.name, { root: file.root }, (error?: Error) => {
		if (error && !res.headersSent) {
			res.status(404).send("File not found.");
		}
	});
}

/**
 * Resolves symbolic links before the check, because a link can point out of the folder.
 */
async function resolveInside(dir: string, segments: string[]): Promise<{ root: string; name: string } | undefined> {
	try {
		const root = await realpath(dir);
		const name = path.relative(root, await realpath(path.resolve(root, ...segments)));
		const isInside = name !== "" && !path.isAbsolute(name) && name.split(path.sep)[0] !== "..";
		return isInside ? { root, name } : undefined;
	} catch {
		return undefined;
	}
}
