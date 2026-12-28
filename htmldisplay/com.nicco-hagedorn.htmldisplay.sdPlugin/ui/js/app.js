/**
 * Shows only the fields that apply to the current settings, and connects the refresh button.
 * Both settings pages use this script.
 */
(() => {
	const { streamDeckClient } = window.SDPIComponents;

	const show = (id, isVisible) => {
		document.getElementById(id).classList.toggle("hidden", !isVisible);
	};

	const showSource = (sourceType) => {
		show("directInputGroup", sourceType !== "file");
		show("fileInputGroup", sourceType === "file");
	};

	const showWindowSize = (windowMode) => {
		show("popupSizeGroup", windowMode !== "browser");
	};

	// The fields start hidden. This prevents that they flicker while the settings load.
	streamDeckClient.getSettings().then(({ settings }) => {
		showSource(settings.sourceType);
		showWindowSize(settings.windowMode);
	});
	const onChange = (setting, update) => {
		const field = document.querySelector(`[setting="${setting}"]`);
		field.addEventListener("valuechange", () => {
			update(field.value);
		});
	};
	onChange("sourceType", showSource);
	onChange("windowMode", showWindowSize);

	document.getElementById("refreshPreview").addEventListener("click", () => {
		streamDeckClient.send("sendToPlugin", { event: "refreshPreview" });
	});
})();
