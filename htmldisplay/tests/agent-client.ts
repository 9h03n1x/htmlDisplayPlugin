import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";

/** Connects as an agent does, with the URL and the token from the setup text. */
export async function connectAgent(setup: string): Promise<Client> {
	const { url, authorization } = parseSetup(setup);
	const client = new Client({ name: "test", version: "1.0.0" });
	const requestInit = { headers: { Authorization: authorization } };
	await client.connect(new StreamableHTTPClientTransport(new URL(url), { requestInit }));
	return client;
}

export function parseSetup(setup: string): { url: string; authorization: string } {
	const url = /^URL: (.+)$/m.exec(setup)?.[1];
	const authorization = /^Header: Authorization: (.+)$/m.exec(setup)?.[1];
	if (!url || !authorization) {
		throw new Error("The setup text is not complete.");
	}
	return { url, authorization };
}
