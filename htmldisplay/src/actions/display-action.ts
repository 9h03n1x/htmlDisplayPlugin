import type { KeyDownEvent, WillAppearEvent, DidReceiveSettingsEvent, SendToPluginEvent } from "@elgato/streamdeck";
import streamDeck, { action, SingletonAction } from "@elgato/streamdeck";

// Define JsonValue type locally since it's not exported from @elgato/streamdeck
type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };
import open, { apps } from 'open';
import { ServerManager } from "../managers/ServerManager";
import { ImageGenerator } from "../utils/ImageGenerator";

type DisplaySettings = {
    sourceType?: 'direct' | 'file';
    htmlContent?: string;
    filePath?: string;
    windowMode?: 'popup' | 'browser';
    windowWidth?: string;
    windowHeight?: string;
};

@action({ UUID: "com.nicco-hagedorn.htmldisplay.show" })
export class DisplayAction extends SingletonAction<DisplaySettings> {

    private settingsCache = new Map<string, DisplaySettings>();

    override async onWillAppear(ev: WillAppearEvent<DisplaySettings>) {
        this.settingsCache.set(ev.action.id, ev.payload.settings);
        
        // Register listener if not already done (hacky in constructor, better here but need to avoid duplicates)
        // Actually, let's just do the logic here.
        
        this.updateContent(ev.action.id, ev.payload.settings);
        await this.updateImage(ev.action.id, ev.payload.settings);
    }

    override async onDidReceiveSettings(ev: DidReceiveSettingsEvent<DisplaySettings>) {
        this.settingsCache.set(ev.action.id, ev.payload.settings);
        this.updateContent(ev.action.id, ev.payload.settings);
        await this.updateImage(ev.action.id, ev.payload.settings);
    }

	    override async onKeyDown(ev: KeyDownEvent<DisplaySettings>) {
        this.settingsCache.set(ev.action.id, ev.payload.settings);
        const settings = ev.payload.settings;
	        const server = ServerManager.getInstance();
	        await server.start();

        // Ensure we are listening for changes (idempotent)
        this.ensureListener();

        // Check if window is already open and connected
        if (server.hasConnection(ev.action.id)) {
            server.closeWindow(ev.action.id);
            return;
        }

	        
	        const url = `${server.getBaseUrl()}/view/${ev.action.id}`;
	        const width = parseInt(settings.windowWidth || '800');
	        const height = parseInt(settings.windowHeight || '600');
	        const isMac = process.platform === 'darwin';

	        try {
	            if (settings.windowMode === 'browser' || isMac) {
	                // On macOS we always fall back to the system browser for maximum compatibility
	                await open(url);
	            } else {
	                // Popup mode on platforms where we can rely on Chrome
	                await open(url, {
	                    app: {
	                        name: apps.chrome,
	                        arguments: [`--app=${url}`, `--window-size=${width},${height}`]
	                    }
	                });
	            }
	        } catch (error) {
	            // If Chrome is not available or anything else fails, fall back to the default browser
	            console.error('[DisplayAction] Failed to open popup/browser window, falling back to default browser:', error);
	            try {
	                await open(url);
	            } catch (fallbackError) {
	                console.error('[DisplayAction] Fallback open() also failed:', fallbackError);
	            }
	        }
    }

    private listenerRegistered = false;
    private ensureListener() {
        if (this.listenerRegistered) return;
        this.listenerRegistered = true;

        ServerManager.getInstance().onConnectionChange((actionId) => {
            const settings = this.settingsCache.get(actionId);
            if (settings) {
                this.updateImage(actionId, settings).catch((error: unknown) => {
                    console.error("[DisplayAction] Failed to update the key image:", error);
                });
            }
        });
    }

	    private updateContent(actionId: string, settings: DisplaySettings): void {
	        const server = ServerManager.getInstance();

	        const sourceType = settings.sourceType ?? 'direct';
	        let content = sourceType === 'file'
	            ? (settings.filePath || '')
	            : (settings.htmlContent || '');

	        // Provide a safe default so the page is never completely empty
	        if (!content && sourceType === 'direct') {
	            content = '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Info Display</title></head><body><p>No content configured for this action.</p></body></html>';
	        }

	        server.registerContent(actionId, sourceType, content);
	    }

    private async updateImage(actionId: string, settings: DisplaySettings) {
        const content = settings.sourceType === 'file' ? (settings.filePath || '') : (settings.htmlContent || '');
        
        if (!content) return;

        const server = ServerManager.getInstance();
        const isOpen = server.hasConnection(actionId);

        const image = ImageGenerator.generatePreview(settings.sourceType ?? 'direct', content, isOpen);
        
        await streamDeck.actions.getActionById(actionId)?.setImage(image);
    }

    /**
     * Handle messages from the Property Inspector.
     * This is called when the PI sends data to the plugin using sendToPlugin().
     */
    override async onSendToPlugin(ev: SendToPluginEvent<JsonValue, DisplaySettings>) {
        const payload = ev.payload as { event?: string } | undefined;

        if (payload?.event === 'refreshPreview') {
            const actionId = ev.action.id;
            const settings = this.settingsCache.get(actionId);

            if (settings) {
                console.log(`[DisplayAction] Refreshing preview for action: ${actionId}`);
                await this.updateImage(actionId, settings);
            } else {
                console.warn(`[DisplayAction] No cached settings found for action: ${actionId}`);
            }
        }
    }
}
