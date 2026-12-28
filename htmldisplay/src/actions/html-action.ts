import { action } from "@elgato/streamdeck";
import { createHtmlPage, type HtmlSettings } from "../content/html-page";
import type { Page } from "../content/page";
import { PageAction, type PageSettings } from "./page-action";

@action({ UUID: "com.nicco-hagedorn.htmldisplay.show" })
export class HtmlAction extends PageAction<PageSettings & HtmlSettings> {
	protected override createPage(settings: HtmlSettings): Page {
		return createHtmlPage(settings);
	}
}
