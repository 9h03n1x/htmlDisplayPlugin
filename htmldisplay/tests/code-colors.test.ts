import { describe, expect, it } from "vitest";
import { createMarkdownPage } from "../src/content/markdown-page";

const render = (markdownContent: string) => createMarkdownPage({ markdownContent }).readHtml();

describe("code blocks in Markdown", () => {
	it("adds colors for a known language", async () => {
		const html = await render("```ts title=example\nconst a = 1;\n```");
		expect(html).toContain('<span class="hljs-keyword">const</span>');
		expect(html).toContain(".hljs-keyword");
	});

	it.each(["", "unknown-language"])("escapes the code and adds no colors for the language %j", async (language) => {
		const html = await render(`\`\`\`${language}\n<script>a && b</script>\n\`\`\``);
		expect(html).toContain("<pre><code>&lt;script&gt;a &amp;&amp; b&lt;/script&gt;</code></pre>");
	});

	it("escapes the code of a known language", async () => {
		expect(await render("```html\n<script>x</script>\n```")).not.toContain("<script>");
	});
});
