import { McpServer, type CallToolResult } from "@modelcontextprotocol/server";
import * as z from "zod";
import { NO_DISPLAYS, UnknownDisplayError, type AgentDisplays } from "./agent-displays";

const MAX_HTML_LENGTH = 1024 * 1024;

const INSTRUCTIONS = `Shows HTML pages on keys of the user's Stream Deck. The user opens the page with a key press.
Use push_html when the user asks you to show something on a display. Each push replaces the previous content.`;

const HTML_DESCRIPTION = `A complete HTML document with inline CSS and scripts. Local files are not available.
Optional: add <meta name="sd-preview" content="data:image/svg+xml;base64,..."> to set the 144 x 144 image of the key.`;

const display = z.string().describe("Name of the display, from list_displays");

/**
 * Creates the MCP server that an agent uses.
 */
export function createAgentTools(displays: AgentDisplays, version: string): McpServer {
	const server = new McpServer({ name: "info-display", version }, { instructions: INSTRUCTIONS });

	server.registerTool(
		"list_displays",
		{
			description: "List the Stream Deck keys that can show your HTML.",
			inputSchema: z.object({}),
			annotations: { readOnlyHint: true }
		},
		() => toResult(displays.getNames().join("\n") || NO_DISPLAYS)
	);

	server.registerTool(
		"push_html",
		{
			description: "Show an HTML page on a Stream Deck key. An open window updates immediately.",
			inputSchema: z.object({ display, html: z.string().min(1).max(MAX_HTML_LENGTH).describe(HTML_DESCRIPTION) }),
			annotations: { destructiveHint: false, idempotentHint: true, openWorldHint: false }
		},
		(input) =>
			run(() => {
				displays.push(input.display, input.html);
				return `The display ${JSON.stringify(input.display)} has the new page.`;
			})
	);

	server.registerTool(
		"clear_display",
		{
			description: "Remove your HTML from a Stream Deck key. The key then shows the content that the user configured.",
			inputSchema: z.object({ display }),
			annotations: { destructiveHint: false, idempotentHint: true, openWorldHint: false }
		},
		(input) =>
			run(() => {
				displays.clear(input.display);
				return `The display ${JSON.stringify(input.display)} shows its configured content.`;
			})
	);

	return server;
}

function run(change: () => string): CallToolResult {
	try {
		return toResult(change());
	} catch (error) {
		if (error instanceof UnknownDisplayError) {
			return { ...toResult(error.message), isError: true };
		}
		throw error;
	}
}

function toResult(text: string): CallToolResult {
	return { content: [{ type: "text", text }] };
}
