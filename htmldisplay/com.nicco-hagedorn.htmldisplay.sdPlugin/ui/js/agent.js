// Settings of the agent feature. The plugin sends the status and the setup text.
(() => {
	const { streamDeckClient } = window.SDPIComponents;
	const group = document.getElementById("agentGroup");
	const status = document.getElementById("agentStatus");
	const copyButton = document.getElementById("copyAgentSetup");
	let setup = "";

	const send = (event) => streamDeckClient.send("sendToPlugin", { event });

	// The clipboard API is not available in each version of the Stream Deck window.
	const copy = (text) => {
		const field = document.createElement("textarea");
		field.value = text;
		document.body.append(field);
		field.select();
		const isCopied = document.execCommand("copy");
		field.remove();
		return isCopied;
	};

	streamDeckClient.didReceiveSettings.subscribe(({ payload }) => {
		group.classList.toggle("hidden", !payload.settings.agentAccess);
	});

	document.querySelector("[setting=agentAccess]").addEventListener("valuechange", (event) => {
		group.classList.toggle("hidden", !event.target.value);
	});

	streamDeckClient.sendToPropertyInspector.subscribe(({ payload }) => {
		if (payload.event !== "agentStatus") return;
		setup = payload.setup ?? "";
		status.textContent = payload.message;
		copyButton.disabled = setup === "";
	});

	copyButton.addEventListener("click", () => {
		status.textContent = copy(setup) ? "Copied. Paste the text into your agent." : "The copy failed. Try again.";
	});

	document.getElementById("replaceAgentToken").addEventListener("click", () => {
		send("replaceAgentToken");
	});

	send("getAgentStatus");
})();
