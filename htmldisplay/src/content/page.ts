/**
 * Content that a key can show in a window.
 */
export type Page = {
	/** Reads the current HTML. Rejects when the content is not available. */
	readHtml: () => Promise<string>;
	/** Folder of the files that the page can load, such as images and stylesheets. */
	assetDir?: string;
};

/**
 * Finds the page that belongs to an action. The server depends only on this interface.
 */
export type PageProvider = {
	getPage: (actionId: string) => Page | undefined;
};
