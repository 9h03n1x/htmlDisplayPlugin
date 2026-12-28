import { ConfiguredPages } from "../content/configured-pages";
import type { Page, PageStore } from "../content/page";

type Display = { name: string; isVisible: boolean };
type ChangeListener = (actionId: string, change: "pushed" | "cleared") => void;

/** An error that tells the agent how to correct its call. */
export class UnknownDisplayError extends Error {}

/**
 * Knows the keys that accept content from agents. Pushed content has priority over the configured page.
 */
export class AgentDisplays implements PageStore {
	private readonly configured = new ConfiguredPages();
	private readonly displays = new Map<string, Display>();
	private readonly pushed = new Map<string, Page>();
	private readonly unseen = new Set<string>();
	private readonly listeners: ChangeListener[] = [];

	public getPage(actionId: string): Page | undefined {
		return this.pushed.get(actionId) ?? this.configured.getPage(actionId);
	}

	public setPage(actionId: string, page: Page): void {
		this.configured.setPage(actionId, page);
	}

	/**
	 * Gives a visible key a name. Returns false when another visible key has the name.
	 */
	public register(actionId: string, name: string): boolean {
		const owner = this.findActionId(name);
		if (owner !== undefined && owner !== actionId) {
			if (this.displays.get(owner)?.isVisible) {
				this.unregister(actionId);
				return false;
			}
			// Stream Deck does not report whether a hidden key still exists, so the visible key gets the name.
			this.unregister(owner);
		}
		this.displays.set(actionId, { name, isVisible: true });
		return true;
	}

	/** Refuses agents for this key, and removes the content that they pushed. */
	public unregister(actionId: string): void {
		this.displays.delete(actionId);
		this.removePushed(actionId);
	}

	/** The key keeps its name and content, because an agent can continue while the user shows another profile. */
	public hide(actionId: string): void {
		const display = this.displays.get(actionId);
		if (display) {
			display.isVisible = false;
		}
	}

	public getNames(): string[] {
		return [...this.displays.values()].map(({ name }) => name);
	}

	public push(name: string, html: string): void {
		const actionId = this.requireActionId(name);
		this.pushed.set(actionId, { readHtml: () => Promise.resolve(html), isUntrusted: true });
		this.unseen.add(actionId);
		this.notify(actionId, "pushed");
	}

	public clear(name: string): void {
		this.removePushed(this.requireActionId(name));
	}

	public isUnseen(actionId: string): boolean {
		return this.unseen.has(actionId);
	}

	public markSeen(actionId: string): void {
		this.unseen.delete(actionId);
	}

	public onChange(listener: ChangeListener): void {
		this.listeners.push(listener);
	}

	private removePushed(actionId: string): void {
		this.unseen.delete(actionId);
		if (this.pushed.delete(actionId)) {
			this.notify(actionId, "cleared");
		}
	}

	private notify(actionId: string, change: "pushed" | "cleared"): void {
		for (const listener of this.listeners) {
			listener(actionId, change);
		}
	}

	private findActionId(name: string): string | undefined {
		const key = toKey(name);
		return [...this.displays].find(([, display]) => toKey(display.name) === key)?.[0];
	}

	private requireActionId(name: string): string {
		const actionId = this.findActionId(name);
		if (actionId !== undefined) {
			return actionId;
		}
		const names = this.getNames();
		throw new UnknownDisplayError(
			names.length > 0
				? `No display has the name ${JSON.stringify(name)}. Available displays: ${names.join(", ")}.`
				: NO_DISPLAYS
		);
	}
}

export const NO_DISPLAYS =
	'No display is available. Ask the user to turn on "Allow AI agents" for a Show HTML key and to show that key once on the Stream Deck.';

/** Agents often change the case of a name. */
function toKey(name: string): string {
	return name.trim().toLowerCase();
}
