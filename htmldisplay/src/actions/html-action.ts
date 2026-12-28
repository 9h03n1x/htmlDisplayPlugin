import { action, type AssistantActionConfig } from "@elgato/streamdeck";
import { createHtmlPage, htmlSettingsSchema, type HtmlSettings } from "../content/html-page";
import type { Page } from "../content/page";
import { windowSettingsSchema } from "../window/open-window";
import { PageAction, type PageSettings } from "./page-action";

@action({ UUID: "com.nicco-hagedorn.htmldisplay.show" })
export class HtmlAction extends PageAction<PageSettings & HtmlSettings> {
	public static override readonly assistantConfig: AssistantActionConfig = {
		settingsSchema: htmlSettingsSchema.extend(windowSettingsSchema.shape)
	};

	protected override createPage(settings: HtmlSettings): Page {
		return createHtmlPage(settings);
	}
}
