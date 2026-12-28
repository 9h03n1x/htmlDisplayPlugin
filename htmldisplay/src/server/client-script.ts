/**
 * Adds the script that connects a page to the plugin, so that the plugin can close its window or load new content.
 */
export function injectClientScript(html: string, actionId: string): string {
	const id = toScriptString(actionId);
	const script = `<script>
(() => {
	const socket = new WebSocket("ws://" + location.host + "/?actionId=" + ${id});
	socket.onmessage = (event) => {
		if (event.data === "close") window.close();
		if (event.data === "reload") location.reload();
	};
})();
</script>`;

	const bodyEnd = html.toLowerCase().lastIndexOf("</body>");
	return bodyEnd === -1 ? html + script : html.slice(0, bodyEnd) + script + html.slice(bodyEnd);
}

/**
 * Creates the window of an untrusted page. The page loads in a frame, so that its scripts cannot reach the plugin.
 */
export function createFrameWindow(actionId: string): string {
	// The frame loads after the connection, so that a push cannot arrive between the two steps.
	return `<!DOCTYPE html>
<html lang="en">
<head>
	<meta charset="utf-8">
	<title>Info Display</title>
	<style>
		html, body { height: 100%; margin: 0; overflow: hidden; }
		iframe { display: block; width: 100%; height: 100%; border: 0; }
	</style>
</head>
<body>
<iframe title="Info Display"></iframe>
<script>
(() => {
	const socket = new WebSocket("ws://" + location.host + "/?actionId=" + ${toScriptString(actionId)});
	const load = () => { document.querySelector("iframe").src = "?frame"; };
	socket.onopen = load;
	socket.onmessage = (event) => {
		if (event.data === "close") window.close();
		if (event.data === "reload") load();
	};
})();
</script>
</body>
</html>`;
}

/** The escaped "<" prevents that an identifier ends the script element. */
function toScriptString(actionId: string): string {
	return JSON.stringify(encodeURIComponent(actionId)).replaceAll("<", "\\u003c");
}
