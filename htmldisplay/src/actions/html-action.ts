import streamDeck, {
	action,
	type AssistantActionConfig,
	type DidReceiveSettingsEvent,
	type SendToPluginEvent,
	type WillAppearEvent,
	type WillDisappearEvent
} from "@elgato/streamdeck";
import type { AgentAccess, AgentAccessState } from "../agent/agent-access";
import type { AgentDisplays } from "../agent/agent-displays";
import { createHtmlPage, htmlSettingsSchema, type HtmlSettings } from "../content/html-page";
import type { Page } from "../content/page";
import type { Indicator } from "../preview/key-image";
import type { ContentServer } from "../server/content-server";
import { windowSettingsSchema } from "../window/open-window";
import { PageAction, type JsonValue, type PageSettings } from "./page-action";

/** Time for a new window to connect. A second push in this time must not open a second window. */
const WINDOW_START_MS = 5000;

type Settings = PageSettings &
	HtmlSettings & {
		agentAccess?: boolean;
		agentName?: string;
		agentOpensWindow?: boolean;
	};

type AgentKey = { settings: Settings; hasName: boolean; isDuplicate: boolean; openedAt: number };

@action({ UUID: "com.nicco-hagedorn.htmldisplay.show" })
export class HtmlAction extends PageAction<Settings> {
	/** The agent settings are absent, because only the user can give access to an agent. */
	public static override readonly assistantConfig: AssistantActionConfig = {
		settingsSchema: htmlSettingsSchema.extend(windowSettingsSchema.shape)
	};

	/** The keys that allow agents, also when they are not visible. */
	private readonly agentKeys = new Map<string, AgentKey>();

	public constructor(
		server: ContentServer,
		private readonly displays: AgentDisplays,
		private readonly access: AgentAccess
	) {
		super(server, displays);
		server.onConnectionChange((actionId, isOpen) => {
			if (isOpen) {
				displays.markSeen(actionId);
			}
		});
		displays.onChange((actionId, change) => {
			void this.showChange(actionId, change);
		});
	}

	public override async onWillAppear(ev: WillAppearEvent<Settings>): Promise<void> {
		await super.onWillAppear(ev);
		await this.configureAgent(ev.action.id, ev.payload.settings);
	}

	public override onWillDisappear(ev: WillDisappearEvent<Settings>): void {
		super.onWillDisappear(ev);
		this.displays.hide(ev.action.id);
	}

	public override async onDidReceiveSettings(ev: DidReceiveSettingsEvent<Settings>): Promise<void> {
		await super.onDidReceiveSettings(ev);
		await this.configureAgent(ev.action.id, ev.payload.settings);
	}

	public override async onSendToPlugin(ev: SendToPluginEvent<JsonValue, Settings>): Promise<void> {
		await super.onSendToPlugin(ev);
		const event = ev.payload instanceof Object && "event" in ev.payload ? ev.payload.event : undefined;
		if (event === "getAgentStatus") {
			// A name can be free again, because the user changed the other key.
			await this.configureAgent(ev.action.id, await ev.action.getSettings());
		} else if (event === "replaceAgentToken") {
			await this.sendStatus(await this.access.replaceToken(this.agentKeys.size > 0));
		}
	}

	/** Applies a changed port. Call it also when the global settings change. */
	public async updateAccess(): Promise<void> {
		await this.sendStatus(await this.access.update(this.agentKeys.size > 0));
	}

	protected override createPage(settings: HtmlSettings): Page {
		return createHtmlPage(settings);
	}

	protected override getIndicator(actionId: string): Indicator | undefined {
		return super.getIndicator(actionId) ?? (this.displays.isUnseen(actionId) ? "new" : undefined);
	}

	private async configureAgent(actionId: string, settings: Settings): Promise<void> {
		if (settings.agentAccess) {
			const name = settings.agentName?.trim() ?? "";
			const isRegistered = name !== "" && this.displays.register(actionId, name);
			if (name === "") {
				this.displays.unregister(actionId);
			}
			this.agentKeys.set(actionId, {
				settings,
				hasName: name !== "",
				isDuplicate: name !== "" && !isRegistered,
				openedAt: this.agentKeys.get(actionId)?.openedAt ?? 0
			});
		} else {
			this.displays.unregister(actionId);
			this.agentKeys.delete(actionId);
		}
		await this.updateAccess();
	}

	private async showChange(actionId: string, change: "pushed" | "cleared"): Promise<void> {
		this.server.reloadWindow(actionId);
		await this.updateImage(actionId);

		const key = this.agentKeys.get(actionId);
		const isStarting = key !== undefined && Date.now() - key.openedAt < WINDOW_START_MS;
		if (change === "cleared" || !key?.settings.agentOpensWindow || isStarting || this.server.isWindowOpen(actionId)) {
			return;
		}
		key.openedAt = Date.now();
		try {
			await this.showWindow(actionId, key.settings);
		} catch (error) {
			this.logger.error("Failed to open the window for an agent.", error);
			const key = streamDeck.actions.getActionById(actionId);
			if (key?.isKey()) {
				await key.showAlert();
			}
		}
	}

	/** The settings page shows the status of the key that the user edits. */
	private async sendStatus(access: AgentAccessState): Promise<void> {
		const actionId = streamDeck.ui.action?.id;
		if (actionId !== undefined) {
			await streamDeck.ui.sendToPropertyInspector({
				event: "agentStatus",
				...describeStatus(this.agentKeys.get(actionId), access)
			});
		}
	}
}

function describeStatus(key: AgentKey | undefined, access: AgentAccessState): { message: string; setup?: string } {
	if (!key || access.status === "off") {
		return { message: "" };
	}
	if (!key.hasName) {
		return { message: "Enter a name. The agent uses it to find this key." };
	}
	if (key.isDuplicate) {
		return { message: "Another key has this name. Enter a different name." };
	}
	if (access.status === "failed") {
		return {
			message:
				access.reason === "port-in-use"
					? `Another program uses port ${access.port}. Enter a different port.`
					: `The agent connection did not start on port ${access.port}. Read the plugin log.`
		};
	}
	return { message: "Ready. Copy the setup text and paste it into your agent.", setup: access.setup };
}
