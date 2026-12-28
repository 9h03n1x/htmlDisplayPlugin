import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Page } from "./page";

const EMPTY_PAGE = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><title>Info Display</title></head>
<body><p>No content configured for this action.</p></body>
</html>`;

export type HtmlSettings = {
	sourceType?: "direct" | "file";
	htmlContent?: string;
	filePath?: string;
};

export function createHtmlPage({ sourceType, htmlContent, filePath }: HtmlSettings): Page {
	if (sourceType === "file") {
		return createFilePage(filePath, (html) => html);
	}
	return { readHtml: () => Promise.resolve(htmlContent || EMPTY_PAGE) };
}

/**
 * Creates a page that reads its file again for each request, so that the window shows the latest version.
 */
export function createFilePage(filePath: string | undefined, toHtml: (text: string) => string): Page {
	if (!filePath) {
		return { readHtml: () => Promise.reject(new Error("No file is selected.")) };
	}
	return {
		readHtml: async () => toHtml(await readFile(filePath, "utf-8")),
		assetDir: path.dirname(filePath)
	};
}
