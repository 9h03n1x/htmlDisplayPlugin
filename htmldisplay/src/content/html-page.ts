import { readFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import type { Page } from "./page";

const EMPTY_PAGE = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><title>Info Display</title></head>
<body><p>No content configured for this action.</p></body>
</html>`;

export const htmlSettingsSchema = z.object({
	sourceType: z
		.enum(["direct", "file"])
		.optional()
		.describe('Where the page comes from: "direct" shows htmlContent, "file" shows filePath. The default is "direct".'),
	htmlContent: z
		.string()
		.optional()
		.describe(
			'The complete HTML document to show when sourceType is "direct". It cannot load local files. ' +
				'An optional <meta name="sd-preview" content="data:image/..."> tag sets the key image.'
		),
	filePath: z
		.string()
		.optional()
		.describe(
			'The absolute path of the HTML file to show when sourceType is "file". ' +
				"The page can load other files from the folder of this file."
		)
});

export type HtmlSettings = z.infer<typeof htmlSettingsSchema>;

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
