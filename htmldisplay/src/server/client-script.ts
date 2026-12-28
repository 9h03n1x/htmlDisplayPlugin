/**
 * Adds the script that connects a page to the plugin, so that the plugin can close its window.
 */
export function injectClientScript(html: string, actionId: string): string {
	// The escaped "<" prevents that an identifier ends the script element.
	const id = JSON.stringify(encodeURIComponent(actionId)).replaceAll("<", "\\u003c");
	const script = `<script>
(() => {
	const socket = new WebSocket("ws://" + location.host + "/?actionId=" + ${id});
	socket.onmessage = (event) => {
		if (event.data === "close") window.close();
	};
})();
</script>`;

	const bodyEnd = html.toLowerCase().lastIndexOf("</body>");
	return bodyEnd === -1 ? html + script : html.slice(0, bodyEnd) + script + html.slice(bodyEnd);
}
