import { action } from "@elgato/streamdeck";
import { createMarkdownPage, type MarkdownSettings } from "../content/markdown-page";
import type { Page } from "../content/page";
import { PageAction, type PageSettings } from "./page-action";

@action({ UUID: "com.nicco-hagedorn.htmldisplay.markdown" })
export class MarkdownAction extends PageAction<PageSettings & MarkdownSettings> {
	protected override createPage(settings: MarkdownSettings): Page {
		return createMarkdownPage(settings);
	}
}
