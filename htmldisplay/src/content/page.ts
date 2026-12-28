/**
 * Content that a key can show in a window.
 */
export type Page = {
	/** Reads the current HTML. Rejects when the content is not available. */
	readHtml: () => Promise<string>;
	/** Folder of the files that the page can load, such as images and stylesheets. */
	assetDir?: string;
	/** The page comes from another program. Its scripts run in an isolated frame. */
	isUntrusted?: boolean;
};

/**
 * Finds the page that belongs to an action. The server depends only on this interface.
 */
export type PageProvider = {
	getPage: (actionId: string) => Page | undefined;
};

/**
 * Also accepts the page that the user configured for an action.
 */
export type PageStore = PageProvider & {
	setPage: (actionId: string, page: Page) => void;
};
