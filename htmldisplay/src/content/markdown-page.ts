import { Marked } from "marked";
import { z } from "zod";
import { toSvgDataUrl } from "../preview/svg";
import { createCodeStyles, renderCode } from "./code-colors";
import { createFilePage } from "./html-page";
import type { Page } from "./page";

type Theme = "light" | "dark";

const COLORS = {
	dark: { background: "#1e1e1e", text: "#f0f0f0", code: "#2d2d2d", border: "#444" },
	light: { background: "#ffffff", text: "#333333", code: "#f4f4f4", border: "#ddd" }
} as const;

const markdownParser = new Marked({ renderer: { code: ({ text, lang }) => renderCode(text, lang) } });

const KEY_IMAGE = toSvgDataUrl(
	`<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144">
	<rect width="144" height="144" rx="16" fill="#333333"/>
	<text x="72" y="85" font-family="Arial, sans-serif" font-size="70" font-weight="bold" fill="white" text-anchor="middle">M</text>
	<text x="72" y="120" font-family="Arial, sans-serif" font-size="14" fill="#999" text-anchor="middle">\u2193</text>
</svg>`
);

export const markdownSettingsSchema = z.object({
	sourceType: z
		.enum(["direct", "file"])
		.optional()
		.describe(
			'Where the text comes from: "direct" shows markdownContent, "file" shows filePath. The default is "direct".'
		),
	markdownContent: z.string().optional().describe('The Markdown text to show when sourceType is "direct".'),
	filePath: z.string().optional().describe('The absolute path of the Markdown file to show when sourceType is "file".'),
	theme: z.enum(["light", "dark"]).optional().describe('The colors of the page. The default is "dark".')
});

export type MarkdownSettings = z.infer<typeof markdownSettingsSchema>;

export function createMarkdownPage({ sourceType, markdownContent, filePath, theme }: MarkdownSettings): Page {
	const toHtml = (markdown: string): string => renderMarkdown(markdown, theme === "light" ? "light" : "dark");

	if (sourceType === "file") {
		return createFilePage(filePath, toHtml);
	}
	return { readHtml: () => Promise.resolve(toHtml(markdownContent || "# Hello Markdown")) };
}

function renderMarkdown(markdown: string, theme: Theme): string {
	const colors = COLORS[theme];
	return `<!DOCTYPE html>
<html lang="en">
<head>
	<meta charset="utf-8">
	<meta name="viewport" content="width=device-width, initial-scale=1">
	<meta name="sd-preview" content="${KEY_IMAGE}">
	<title>Markdown View</title>
	<style>
		:root { color-scheme: ${theme}; }
		body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: ${colors.background}; color: ${colors.text}; padding: 2rem; line-height: 1.6; }
		pre, code { background: ${colors.code}; padding: 0.2em 0.4em; border-radius: 4px; }
		pre { padding: 1em; overflow-x: auto; }
		pre code { padding: 0; }
		${createCodeStyles(theme)}
		h1, h2, h3 { border-bottom: 1px solid ${colors.border}; padding-bottom: 0.3em; }
		a { color: #58a6ff; }
		blockquote { border-left: 4px solid #444; padding-left: 1em; margin-left: 0; color: #888; }
	</style>
</head>
<body>${markdownParser.parse(markdown, { async: false })}</body>
</html>`;
}
