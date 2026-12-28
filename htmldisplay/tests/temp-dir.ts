import { mkdtemp, rm, writeFile, mkdir } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { onTestFinished } from "vitest";

/**
 * Creates a folder with files for one test, and removes it after the test.
 */
export async function createTempDir(files: Record<string, string>): Promise<string> {
	const dir = await mkdtemp(path.join(os.tmpdir(), "htmldisplay-"));
	onTestFinished(() => rm(dir, { recursive: true }));
	for (const [name, content] of Object.entries(files)) {
		const file = path.join(dir, name);
		await mkdir(path.dirname(file), { recursive: true });
		await writeFile(file, content);
	}
	return dir;
}
