import type { Page, PageProvider } from "./page";

/**
 * Holds the page that the user configured for each visible action.
 */
export class ConfiguredPages implements PageProvider {
	private readonly pages = new Map<string, Page>();

	public getPage(actionId: string): Page | undefined {
		return this.pages.get(actionId);
	}

	public setPage(actionId: string, page: Page): void {
		this.pages.set(actionId, page);
	}
}
