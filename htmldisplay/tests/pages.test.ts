import { writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createHtmlPage } from "../src/content/html-page";
import { createMarkdownPage } from "../src/content/markdown-page";
import { createTempDir } from "./temp-dir";

describe("createHtmlPage", () => {
	it("uses the direct input when no source is stored", async () => {
		expect(await createHtmlPage({ htmlContent: "<p>Hi</p>" }).readHtml()).toBe("<p>Hi</p>");
	});

	it("shows a message when the direct input is empty", async () => {
		expect(await createHtmlPage({ htmlContent: "" }).readHtml()).toContain("No content configured");
	});

	it("reads the current version of the file for each request", async () => {
		const dir = await createTempDir({ "page.html": "first" });
		const filePath = path.join(dir, "page.html");
		const page = createHtmlPage({ sourceType: "file", filePath });
		expect(await page.readHtml()).toBe("first");
		await writeFile(filePath, "second");
		expect(await page.readHtml()).toBe("second");
		expect(page.assetDir).toBe(dir);
	});

	it.each([undefined, "", "/does/not/exist.html"])("rejects when the file is %j", async (filePath) => {
		await expect(createHtmlPage({ sourceType: "file", filePath }).readHtml()).rejects.toThrow();
	});
});

describe("createMarkdownPage", () => {
	it("renders the direct input", async () => {
		expect(await createMarkdownPage({ markdownContent: "**bold**" }).readHtml()).toContain("<strong>bold</strong>");
	});

	it("renders the selected file and not the direct input", async () => {
		const dir = await createTempDir({ "notes.md": "# From file" });
		const html = await createMarkdownPage({
			sourceType: "file",
			filePath: path.join(dir, "notes.md"),
			markdownContent: "# From input"
		}).readHtml();
		expect(html).toContain("<h1>From file</h1>");
		expect(html).not.toContain("From input");
	});

	it("uses the dark theme unless the user selects the light theme", async () => {
		expect(await createMarkdownPage({}).readHtml()).toContain("background: #1e1e1e");
		expect(await createMarkdownPage({ theme: "light" }).readHtml()).toContain("background: #ffffff");
	});
});
