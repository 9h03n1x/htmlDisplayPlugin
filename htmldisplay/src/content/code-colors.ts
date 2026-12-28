import highlighter from "highlight.js/lib/common";
import { escapeXml } from "../preview/svg";

type Palette = { keyword: string; string: string; number: string; title: string; comment: string; tag: string };

/** Each color has a contrast of at least 4.5:1 on the code background of its theme. */
const PALETTES = {
	dark: {
		keyword: "#ff938a",
		string: "#a5d6ff",
		number: "#79c0ff",
		title: "#d2a8ff",
		comment: "#a3abb3",
		tag: "#7ee787"
	},
	light: {
		keyword: "#b3202c",
		string: "#0a3069",
		number: "#0550ae",
		title: "#6f3cc4",
		comment: "#59636e",
		tag: "#116329"
	}
} as const satisfies Record<string, Palette>;

const SELECTORS: Record<keyof Palette, string> = {
	keyword: ".hljs-keyword, .hljs-type, .hljs-template-tag, .hljs-deletion",
	string: ".hljs-string, .hljs-regexp",
	number: ".hljs-number, .hljs-literal, .hljs-built_in, .hljs-attr, .hljs-attribute, .hljs-variable, .hljs-meta",
	title: ".hljs-title, .hljs-section",
	comment: ".hljs-comment, .hljs-quote",
	tag: ".hljs-name, .hljs-selector-tag, .hljs-symbol, .hljs-bullet, .hljs-addition"
};

export function createCodeStyles(theme: keyof typeof PALETTES): string {
	const palette: Palette = PALETTES[theme];
	return Object.entries(SELECTORS)
		.map(([name, selector]) => `${selector} { color: ${palette[name as keyof Palette]}; }`)
		.join("\n");
}

/**
 * Converts a code block to HTML. Code without a known language stays in one color, because a guess is often wrong.
 */
export function renderCode(code: string, language: string | undefined): string {
	const name = language?.trim().split(/\s/)[0] ?? "";
	const html = highlighter.getLanguage(name)
		? highlighter.highlight(code, { language: name, ignoreIllegals: true }).value
		: escapeXml(code);
	return `<pre><code>${html}</code></pre>\n`;
}
