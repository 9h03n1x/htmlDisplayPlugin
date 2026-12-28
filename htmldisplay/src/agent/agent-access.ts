import { randomBytes } from "node:crypto";
import type { McpServer } from "@modelcontextprotocol/server";
import { AgentServer, getAgentUrl } from "./agent-server";

const DEFAULT_PORT = 29117;

export type AgentSettings = { agentPort?: string; agentToken?: string };

export type AgentAccessState =
	| { status: "off" }
	| { status: "ready"; setup: string }
	| { status: "failed"; port: number; reason: "port-in-use" | "unknown" };

export type AgentAccessOptions = {
	createTools: () => McpServer;
	loadSettings: () => Promise<AgentSettings>;
	saveSettings: (settings: AgentSettings) => Promise<void>;
	onError: (error: unknown) => void;
};

/**
 * Runs the agent server only while a key allows agents, and with the port and the token of the user.
 */
export class AgentAccess {
	private running: { server: AgentServer; port: number; token: string } | undefined;
	private state: AgentAccessState = { status: "off" };
	private queue: Promise<unknown> = Promise.resolve();

	public constructor(private readonly options: AgentAccessOptions) {}

	/** Starts, restarts or stops the server, so that it agrees with the settings. */
	public update(isNeeded: boolean): Promise<AgentAccessState> {
		return this.enqueue(async () => {
			this.state = isNeeded ? await this.start() : await this.stop();
			return this.state;
		});
	}

	/** Refuses each agent that has the old token. */
	public async replaceToken(isNeeded: boolean): Promise<AgentAccessState> {
		await this.enqueue(async () => {
			await this.createToken(await this.options.loadSettings());
		});
		return this.update(isNeeded);
	}

	/** Two changes at the same time must not start two servers. */
	private enqueue<T>(change: () => Promise<T>): Promise<T> {
		const result = this.queue.then(change);
		this.queue = result.catch(() => undefined);
		return result;
	}

	private async start(): Promise<AgentAccessState> {
		const settings = await this.options.loadSettings();
		const port = parsePort(settings.agentPort);
		const token = settings.agentToken || (await this.createToken(settings));
		if (this.running?.port !== port || this.running.token !== token) {
			await this.stop();
			try {
				const server = await AgentServer.start({ port, token, createTools: this.options.createTools });
				this.running = { server, port, token };
			} catch (error) {
				this.options.onError(error);
				const isPortInUse = error instanceof Error && "code" in error && error.code === "EADDRINUSE";
				return { status: "failed", port, reason: isPortInUse ? "port-in-use" : "unknown" };
			}
		}
		return { status: "ready", setup: createSetupText(getAgentUrl(port), token) };
	}

	private async stop(): Promise<AgentAccessState> {
		const { running } = this;
		this.running = undefined;
		await running?.server.stop();
		return { status: "off" };
	}

	private async createToken(settings: AgentSettings): Promise<string> {
		const agentToken = randomBytes(32).toString("base64url");
		await this.options.saveSettings({ ...settings, agentToken });
		return agentToken;
	}
}

export function parsePort(value: string | undefined): number {
	const port = Number(value || DEFAULT_PORT);
	return Number.isInteger(port) && port >= 1024 && port <= 65535 ? port : DEFAULT_PORT;
}

function createSetupText(url: string, token: string): string {
	return `Add the MCP server "info-display" to your configuration. It shows HTML pages on my Stream Deck.

Transport: HTTP
URL: ${url}
Header: Authorization: Bearer ${token}

Command for Claude Code:
claude mcp add --transport http --scope user info-display ${url} --header "Authorization: Bearer ${token}"

The token is a secret. Do not write it to a file of a project.`;
}
