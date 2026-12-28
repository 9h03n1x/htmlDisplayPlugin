import path from "node:path";
import { describe, expect, it } from "vitest";
import { createHtmlPage } from "../src/content/html-page";
import { createKeyImage } from "../src/preview/key-image";
import { createTempDir } from "./temp-dir";

const PNG = "data:image/png;base64,aGVsbG8=";
const SVG_PREFIX = "data:image/svg+xml;base64,";

function decodeSvg(image: string): string {
	expect(image.startsWith(SVG_PREFIX)).toBe(true);
	return Buffer.from(image.slice(SVG_PREFIX.length), "base64").toString("utf-8");
}

const direct = (htmlContent: string) => createHtmlPage({ htmlContent });

describe("createKeyImage", () => {
	it.each([
		`<meta name="sd-preview" content="${PNG}">`,
		`<META content='${PNG}' name='sd-preview' />`,
		`<meta charset="utf-8"><meta\n\tname="sd-preview"\n\tcontent="${PNG}">`
	])("uses the data URL of the meta tag: %s", async (html) => {
		expect(await createKeyImage(direct(html), "HTML", false)).toBe(PNG);
	});

	it("reads an image relative to the HTML file", async () => {
		const dir = await createTempDir({
			"icon.png": "hello",
			"page.html": '<meta name="sd-preview" content="./icon.png">'
		});
		const page = createHtmlPage({ sourceType: "file", filePath: path.join(dir, "page.html") });
		expect(await createKeyImage(page, "page.html", false)).toBe(PNG);
	});

	it("uses the label when the page or its image is not available", async () => {
		const dir = await createTempDir({ "page.html": '<meta name="sd-preview" content="none.png">' });
		for (const name of ["page.html", "none.html"]) {
			const page = createHtmlPage({ sourceType: "file", filePath: path.join(dir, name) });
			expect(decodeSvg(await createKeyImage(page, name, false))).toContain(name);
		}
	});

	it("escapes the label", async () => {
		expect(decodeSvg(await createKeyImage(direct(""), "a&<b>", false))).toContain("a&amp;&lt;b&gt;");
	});

	it.each(["<p>text</p>", `<meta name="sd-preview" content="${PNG}">`])(
		"adds the indicator while the window is open: %s",
		async (html) => {
			expect(decodeSvg(await createKeyImage(direct(html), "HTML", true))).toContain("<circle");
		}
	);
});
