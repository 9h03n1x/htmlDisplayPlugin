import path from "node:path";
import streamDeck, {
	SingletonAction,
	type DidReceiveSettingsEvent,
	type KeyDownEvent,
	type SendToPluginEvent,
	type WillAppearEvent,
	type WillDisappearEvent
} from "@elgato/streamdeck";
import type { Page, PageStore } from "../content/page";
import { createKeyImage, type Indicator } from "../preview/key-image";
import type { ContentServer } from "../server/content-server";
import { openWindow, type WindowSettings } from "../window/open-window";

export type PageSettings = WindowSettings & {
	sourceType?: "direct" | "file";
	filePath?: string;
};

export type JsonValue = Parameters<NonNullable<SingletonAction["onSendToPlugin"]>>[0]["payload"];

/**
 * Shared behavior of the actions that show a page. A subclass only converts its settings to a page.
 */
export abstract class PageAction<T extends PageSettings> extends SingletonAction<T> {
	protected readonly logger = streamDeck.logger.createScope(this.constructor.name);
	private readonly visible = new Map<string, T>();

	public constructor(
		protected readonly server: ContentServer,
		private readonly pages: PageStore
	) {
		super();
		server.onConnectionChange((actionId) => {
			void this.updateImage(actionId);
		});
	}

	protected abstract createPage(settings: T): Page;

	public override async onWillAppear(ev: WillAppearEvent<T>): Promise<void> {
		await this.configure(ev.action.id, ev.payload.settings);
	}

	public override onWillDisappear(ev: WillDisappearEvent<T>): void {
		// The page stays available, because its window can stay open after the user changes the profile.
		this.visible.delete(ev.action.id);
	}

	public override async onDidReceiveSettings(ev: DidReceiveSettingsEvent<T>): Promise<void> {
		await this.configure(ev.action.id, ev.payload.settings);
		// The user or an AI app changed the content.
		this.server.reloadWindow(ev.action.id);
	}

	public override async onSendToPlugin(ev: SendToPluginEvent<JsonValue, T>): Promise<void> {
		const { payload } = ev;
		if (payload instanceof Object && "event" in payload && payload.event === "refreshPreview") {
			await this.updateImage(ev.action.id);
		}
	}

	public override async onKeyDown(ev: KeyDownEvent<T>): Promise<void> {
		const { id } = ev.action;
		try {
			if (this.server.isWindowOpen(id)) {
				this.server.closeWindow(id);
				return;
			}
			await this.showWindow(id, ev.payload.settings);
		} catch (error) {
			this.logger.error("Failed to show the page.", error);
			await ev.action.showAlert();
		}
	}

	protected async showWindow(actionId: string, settings: T): Promise<void> {
		// Read the content first, so that the key shows a missing file and no empty window opens.
		await this.pages.getPage(actionId)?.readHtml();
		await this.server.start();
		await openWindow(this.server.getPageUrl(actionId), settings);
	}

	protected getIndicator(actionId: string): Indicator | undefined {
		return this.server.isWindowOpen(actionId) ? "open" : undefined;
	}

	private async configure(actionId: string, settings: T): Promise<void> {
		this.visible.set(actionId, settings);
		this.pages.setPage(actionId, this.createPage(settings));
		await this.updateImage(actionId);
	}

	protected async updateImage(actionId: string): Promise<void> {
		const settings = this.visible.get(actionId);
		const page = this.pages.getPage(actionId);
		if (!settings || !page) {
			return;
		}
		try {
			const label = settings.sourceType === "file" && settings.filePath ? path.basename(settings.filePath) : "HTML";
			const image = await createKeyImage(page, label, this.getIndicator(actionId));
			const action = streamDeck.actions.getActionById(actionId);
			if (action?.isKey()) {
				await action.setImage(image);
			}
		} catch (error) {
			this.logger.error("Failed to update the key image.", error);
		}
	}
}
