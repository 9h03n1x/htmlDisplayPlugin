import { action, type AssistantActionConfig } from "@elgato/streamdeck";
import { createMarkdownPage, markdownSettingsSchema, type MarkdownSettings } from "../content/markdown-page";
import type { Page } from "../content/page";
import { windowSettingsSchema } from "../window/open-window";
import { PageAction, type PageSettings } from "./page-action";

@action({ UUID: "com.nicco-hagedorn.htmldisplay.markdown" })
export class MarkdownAction extends PageAction<PageSettings & MarkdownSettings> {
	public static override readonly assistantConfig: AssistantActionConfig = {
		settingsSchema: markdownSettingsSchema.extend(windowSettingsSchema.shape)
	};

	protected override createPage(settings: MarkdownSettings): Page {
		return createMarkdownPage(settings);
	}
}
