import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ImageGenerator } from "../src/utils/ImageGenerator";

const PNG = "data:image/png;base64,aGVsbG8=";
const SVG_PREFIX = "data:image/svg+xml;base64,";

function decodeSvg(image: string): string {
	expect(image.startsWith(SVG_PREFIX)).toBe(true);
	return Buffer.from(image.slice(SVG_PREFIX.length), "base64").toString("utf-8");
}

describe("ImageGenerator.generatePreview", () => {
	let dir: string;

	beforeEach(() => {
		dir = fs.mkdtempSync(path.join(os.tmpdir(), "preview-"));
	});

	afterEach(() => {
		fs.rmSync(dir, { recursive: true });
	});

	it("returns the data URL of the sd-preview meta tag without a change", () => {
		const html = `<meta name="sd-preview" content="${PNG}">`;
		expect(ImageGenerator.generatePreview("direct", html)).toBe(PNG);
	});

	it("reads a preview image relative to the HTML file", () => {
		fs.writeFileSync(path.join(dir, "icon.png"), "hello");
		const file = path.join(dir, "page.html");
		fs.writeFileSync(file, '<meta name="sd-preview" content="./icon.png">');
		expect(ImageGenerator.generatePreview("file", file)).toBe(PNG);
	});

	it("shows the file name when the page has no preview image", () => {
		const file = path.join(dir, "page.html");
		fs.writeFileSync(file, "<p>text</p>");
		expect(decodeSvg(ImageGenerator.generatePreview("file", file))).toContain("page.html");
	});

	it("falls back to a text preview when the file does not exist", () => {
		expect(decodeSvg(ImageGenerator.generatePreview("file", path.join(dir, "none.html")))).toContain("none.html");
	});

	it.each([
		["a meta tag image", `<meta name="sd-preview" content="${PNG}">`],
		["a text preview", "<p>text</p>"]
	])("adds the status indicator to %s only while the window is open", (_name, html) => {
		expect(decodeSvg(ImageGenerator.generatePreview("direct", html, true))).toContain("<circle");
		const closed = ImageGenerator.generatePreview("direct", html, false);
		expect(closed === PNG || !decodeSvg(closed).includes("<circle")).toBe(true);
	});
});
