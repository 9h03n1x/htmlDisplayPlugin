import { createHash, timingSafeEqual } from "node:crypto";
import { createServer, type IncomingMessage, type Server } from "node:http";
import { toNodeHandler } from "@modelcontextprotocol/node";
import { createMcpHandler, type McpServer } from "@modelcontextprotocol/server";

const HOST = "127.0.0.1";
const PATH = "/mcp";

export type AgentServerOptions = { port: number; token: string; createTools: () => McpServer };

/**
 * Accepts the calls of local agents. It has a port of its own, so that a displayed page never shares its origin.
 */
export class AgentServer {
	private constructor(private readonly server: Server) {}

	/** Rejects when the port is not available. */
	public static async start({ port, token, createTools }: AgentServerOptions): Promise<AgentServer> {
		const handle = toNodeHandler(createMcpHandler(createTools));
		const server = createServer((req, res) => {
			const status = checkRequest(req, port, token);
			if (status === 200) {
				void handle(req, res);
			} else {
				res.writeHead(status, status === 401 ? { "WWW-Authenticate": "Bearer" } : {}).end();
			}
		});
		await new Promise<void>((resolve, reject) => {
			server.once("error", reject);
			server.listen(port, HOST, () => {
				server.off("error", reject);
				resolve();
			});
		});
		return new AgentServer(server);
	}

	public async stop(): Promise<void> {
		await new Promise<void>((resolve) => {
			this.server.close(() => {
				resolve();
			});
			this.server.closeAllConnections();
		});
	}
}

export function getAgentUrl(port: number): string {
	return `http://${HOST}:${port}${PATH}`;
}

function checkRequest(req: IncomingMessage, port: number, token: string): number {
	const isLocalHost = req.headers.host === `${HOST}:${port}` || req.headers.host === `localhost:${port}`;
	// Only a browser sends an Origin header. The Host check also stops DNS rebinding.
	if (!isLocalHost || req.headers.origin !== undefined) {
		return 403;
	}
	if (!isEqual(req.headers.authorization ?? "", `Bearer ${token}`)) {
		return 401;
	}
	return req.url === PATH ? 200 : 404;
}

/** The hashes have the same length, which `timingSafeEqual` needs. */
function isEqual(actual: string, expected: string): boolean {
	const hash = (text: string): Buffer => createHash("sha256").update(text).digest();
	return timingSafeEqual(hash(actual), hash(expected));
}
