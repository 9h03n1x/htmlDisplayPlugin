/**
 * Runs the Elgato validation on a copy of the plugin.
 *
 * The plugin needs Stream Deck 8.0, but the rules of Elgato accept only versions up to 7.6.
 * The copy uses 7.6, so that all other rules still apply to the plugin.
 * When Elgato accepts 8.0, delete this file and run `streamdeck validate` directly.
 */
import { spawnSync } from "node:child_process";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";

const PLUGIN = "com.nicco-hagedorn.htmldisplay.sdPlugin";
const REQUIRED_VERSION = "8.0";
const ACCEPTED_VERSION = "7.6";

const root = path.resolve(import.meta.dirname, "..");
const cliPackage = createRequire(import.meta.url).resolve("@elgato/cli/package.json");
const cli = path.resolve(path.dirname(cliPackage), JSON.parse(await readFile(cliPackage, "utf-8")).bin.streamdeck);

const directory = await mkdtemp(path.join(os.tmpdir(), "validate-"));
try {
	const copy = path.join(directory, PLUGIN);
	await cp(path.join(root, PLUGIN), copy, { recursive: true });

	const file = path.join(copy, "manifest.json");
	const manifest = JSON.parse(await readFile(file, "utf-8"));
	if (manifest.Software.MinimumVersion !== REQUIRED_VERSION) {
		throw new Error(`Software.MinimumVersion must be ${REQUIRED_VERSION}.`);
	}
	manifest.Software.MinimumVersion = ACCEPTED_VERSION;
	await writeFile(file, JSON.stringify(manifest, undefined, "\t"));

	const { status } = spawnSync(process.execPath, [cli, "validate", copy], { stdio: "inherit" });
	process.exitCode = status ?? 1;
} finally {
	await rm(directory, { recursive: true });
}
