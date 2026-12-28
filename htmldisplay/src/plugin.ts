import streamDeck from "@elgato/streamdeck";
import { HtmlAction } from "./actions/html-action";
import { MarkdownAction } from "./actions/markdown-action";
import { AgentAccess, type AgentSettings } from "./agent/agent-access";
import { AgentDisplays } from "./agent/agent-displays";
import { createAgentTools } from "./agent/agent-tools";
import { ContentServer } from "./server/content-server";

streamDeck.logger.setLevel("info");
// Without this option, each read of the settings also reports a change, and the agent access then reads them again.
streamDeck.settings.useExperimentalMessageIdentifiers = true;

const displays = new AgentDisplays();
const server = new ContentServer(displays);
const access = new AgentAccess({
	createTools: () => createAgentTools(displays, streamDeck.info.plugin.version),
	loadSettings: () => streamDeck.settings.getGlobalSettings<AgentSettings>(),
	saveSettings: (settings) => streamDeck.settings.setGlobalSettings(settings),
	onError: (error) => streamDeck.logger.error("Failed to start the agent server.", error)
});
const htmlAction = new HtmlAction(server, displays, access);

streamDeck.actions.registerAction(htmlAction);
streamDeck.actions.registerAction(new MarkdownAction(server, displays));
streamDeck.settings.onDidReceiveGlobalSettings(() => {
	void htmlAction.updateAccess();
});

await streamDeck.connect();
