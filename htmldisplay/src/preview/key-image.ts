import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Page } from "../content/page";
import { escapeXml, toSvgDataUrl } from "./svg";

const INDICATORS = {
	/** The window is open. */
	open: '<circle cx="124" cy="20" r="10" fill="#00FF00" stroke="white" stroke-width="2"/>',
	/** An agent sent content that the user did not open. The shape also differs, for users who cannot see the color. */
	new: '<rect x="112" y="8" width="24" height="24" rx="4" fill="#FF9500" stroke="white" stroke-width="2"/>'
} as const;

export type Indicator = keyof typeof INDICATORS;

const MAX_LABEL_LENGTH = 10;

const MIME_TYPES: Record<string, string> = {
	".gif": "image/gif",
	".jpeg": "image/jpeg",
	".jpg": "image/jpeg",
	".png": "image/png",
	".svg": "image/svg+xml",
	".webp": "image/webp"
};

/**
 * Creates the key image of a page. It uses the image of the `sd-preview` meta tag, or else the label.
 */
export async function createKeyImage(page: Page, label: string, indicator?: Indicator): Promise<string> {
	const image = await readPreviewImage(page);
	if (image === undefined) {
		return createLabelImage(label, indicator);
	}
	if (!indicator) {
		return image;
	}
	return toSvgDataUrl(
		`<svg width="144" height="144" xmlns="http://www.w3.org/2000/svg"><image href="${escapeXml(image)}" width="144" height="144"/>${INDICATORS[indicator]}</svg>`
	);
}

async function readPreviewImage(page: Page): Promise<string | undefined> {
	try {
		const source = findPreviewSource(await page.readHtml());
		if (!source || source.startsWith("data:image/")) {
			return source;
		}
		const mimeType = MIME_TYPES[path.extname(source).toLowerCase()];
		if (!mimeType || !page.assetDir) {
			return undefined;
		}
		const data = await readFile(path.resolve(page.assetDir, source), "base64");
		return `data:${mimeType};base64,${data}`;
	} catch {
		// The key still needs an image when a file is missing. A key press reports the error to the user.
		return undefined;
	}
}

function findPreviewSource(html: string): string | undefined {
	for (const [tag] of html.matchAll(/<meta\s[^>]*>/gi)) {
		if (readAttribute(tag, "name")?.toLowerCase() === "sd-preview") {
			return readAttribute(tag, "content");
		}
	}
	return undefined;
}

function readAttribute(tag: string, name: "name" | "content"): string | undefined {
	const match = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i").exec(tag);
	return match?.[1] ?? match?.[2];
}

function createLabelImage(label: string, indicator?: Indicator): string {
	return toSvgDataUrl(
		`<svg width="144" height="144" xmlns="http://www.w3.org/2000/svg">
	<rect width="100%" height="100%" fill="#333"/>
	<text x="50%" y="50%" font-family="Arial" font-size="24" fill="white" text-anchor="middle" dy=".3em">${escapeXml(label.slice(0, MAX_LABEL_LENGTH))}</text>
	<text x="50%" y="70%" font-family="Arial" font-size="12" fill="#aaa" text-anchor="middle">HTML</text>
	${indicator ? INDICATORS[indicator] : ""}
</svg>`
	);
}
