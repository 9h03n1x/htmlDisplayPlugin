import open, { apps, openApp } from "open";
import { z } from "zod";

const DEFAULT_WIDTH = 800;
const DEFAULT_HEIGHT = 600;

const sizeSchema = z
	.string()
	.regex(/^[0-9]*$/)
	.optional();

export const windowSettingsSchema = z.object({
	windowMode: z
		.enum(["popup", "browser"])
		.optional()
		.describe(
			'"popup" opens a window without tabs, "browser" opens the default browser. The default is "popup". ' +
				"macOS always opens the default browser."
		),
	windowWidth: sizeSchema.describe(`The popup width in pixels, as digits. The default is ${DEFAULT_WIDTH}.`),
	windowHeight: sizeSchema.describe(`The popup height in pixels, as digits. The default is ${DEFAULT_HEIGHT}.`)
});

export type WindowSettings = z.infer<typeof windowSettingsSchema>;

/**
 * Opens a URL in a popup window, or in the default browser.
 */
export async function openWindow(url: string, settings: WindowSettings): Promise<void> {
	// macOS opens the default browser, because `open -a` does not pass the arguments to a browser that already runs.
	if (settings.windowMode === "browser" || process.platform === "darwin") {
		await open(url);
		return;
	}

	const width = parseSize(settings.windowWidth, DEFAULT_WIDTH);
	const height = parseSize(settings.windowHeight, DEFAULT_HEIGHT);
	try {
		// The list makes `openApp` check the exit code and try the next browser after a failure.
		await openApp([apps.chrome, apps.edge].flat(), {
			arguments: [`--app=${url}`, `--window-size=${width},${height}`]
		});
	} catch {
		await open(url);
	}
}

export function parseSize(value: string | undefined, fallback: number): number {
	const size = Number.parseInt(value ?? "", 10);
	return size > 0 ? size : fallback;
}
