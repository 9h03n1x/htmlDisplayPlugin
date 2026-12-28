import { request } from "node:http";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { AgentAccess, parsePort, type AgentAccessState, type AgentSettings } from "../src/agent/agent-access";
import { AgentDisplays } from "../src/agent/agent-displays";
import { createAgentTools } from "../src/agent/agent-tools";
import { connectAgent, parseSetup } from "./agent-client";
import { getFreePort } from "./free-port";

async function createAccess(settings: AgentSettings = {}) {
	const displays = new AgentDisplays();
	displays.register("a", "build-status");
	const stored = { current: { agentPort: String(await getFreePort()), ...settings } };
	const onError = vi.fn();
	const access = new AgentAccess({
		createTools: () => createAgentTools(displays, "1.0.0"),
		loadSettings: () => Promise.resolve(stored.current),
		saveSettings: (saved) => {
			stored.current = { ...stored.current, ...saved };
			return Promise.resolve();
		},
		onError
	});
	onTestFinished(async () => {
		await access.update(false);
	});
	return { access, displays, onError, stored };
}

function getSetup(state: AgentAccessState): string {
	if (state.status !== "ready") {
		throw new Error(`The status is ${state.status}.`);
	}
	return state.setup;
}

async function post(url: string, headers: Record<string, string>): Promise<number | undefined> {
	return new Promise((resolve, reject) => {
		request(url, { method: "POST", headers }, (response) => {
			response.resume();
			resolve(response.statusCode);
		})
			.on("error", reject)
			.end("{}");
	});
}

describe("agent tools", () => {
	it("lets an agent find a display, push a page and clear it", async () => {
		const { access, displays } = await createAccess();
		const agent = await connectAgent(getSetup(await access.update(true)));
		const list = await agent.callTool({ name: "list_displays", arguments: {} });
		expect(list.content).toEqual([{ type: "text", text: "build-status" }]);

		const html = "<h1>é</h1>";
		const push = await agent.callTool({ name: "push_html", arguments: { display: "build-status", html } });
		expect(push.isError).toBeFalsy();
		expect(await displays.getPage("a")?.readHtml()).toBe(html);

		await agent.callTool({ name: "clear_display", arguments: { display: "build-status" } });
		expect(displays.getPage("a")).toBeUndefined();
	});

	it("reports a wrong name and refuses a page that is too large", async () => {
		const { access, displays } = await createAccess();
		const agent = await connectAgent(getSetup(await access.update(true)));
		const wrong = await agent.callTool({ name: "push_html", arguments: { display: "x", html: "x" } });
		expect(wrong.isError).toBe(true);
		expect(JSON.stringify(wrong.content)).toContain("build-status");

		const html = "x".repeat(1024 * 1024 + 1);
		const large = await agent.callTool({ name: "push_html", arguments: { display: "build-status", html } });
		expect(large.isError).toBe(true);
		expect(displays.getPage("a")).toBeUndefined();
	});
});

describe("agent access", () => {
	it("refuses a wrong token, a web page, a false host and an unknown path", async () => {
		const { access } = await createAccess();
		const { url, authorization } = parseSetup(getSetup(await access.update(true)));
		expect(await post(url, {})).toBe(401);
		expect(await post(url, { authorization: "Bearer wrong" })).toBe(401);
		expect(await post(url, { authorization, origin: "https://example.com" })).toBe(403);
		expect(await post(url, { authorization, origin: new URL(url).origin })).toBe(403);
		expect(await post(url, { authorization, host: "example.com" })).toBe(403);
		expect(await post(new URL("/other", url).href, { authorization })).toBe(404);
	});

	it("does not run while no key allows agents", async () => {
		const { access } = await createAccess();
		const { url } = parseSetup(getSetup(await access.update(true)));
		expect(await access.update(false)).toEqual({ status: "off" });
		await expect(post(url, {})).rejects.toThrow("ECONNREFUSED");
	});

	it("keeps the token after a restart, and refuses the old token after a replacement", async () => {
		const { access, stored } = await createAccess();
		const first = getSetup(await access.update(true));
		const token = stored.current.agentToken;
		await access.update(false);
		expect(getSetup(await access.update(true))).toBe(first);

		const second = getSetup(await access.replaceToken(true));
		expect(stored.current.agentToken).not.toBe(token);
		const { url, authorization } = parseSetup(first);
		expect(await post(url, { authorization })).toBe(401);
		await (await connectAgent(second)).close();
	});

	it("reports a used port, and starts after the user changes the port", async () => {
		const other = await createAccess();
		await other.access.update(true);
		const { agentPort } = other.stored.current;
		const { access, onError, stored } = await createAccess({ agentPort });
		expect(await access.update(true)).toEqual({ status: "failed", port: Number(agentPort), reason: "port-in-use" });
		expect(onError).toHaveBeenCalledOnce();
		stored.current.agentPort = String(await getFreePort());
		expect((await access.update(true)).status).toBe("ready");
	});

	it("starts only one server for simultaneous updates", async () => {
		const { access } = await createAccess();
		const states = await Promise.all([access.update(true), access.update(true)]);
		expect(states.map(({ status }) => status)).toEqual(["ready", "ready"]);
	});

	it.each([undefined, "", "x", "80", "70000", "3000.5"])("uses the default port for %s", (value) => {
		expect(parsePort(value)).toBe(29117);
	});
});
