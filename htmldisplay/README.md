# HTMLDisplay Stream Deck Plugin

This plugin allows you to display custom HTML content in a minimalist popup window or your default browser.

## Features

*   **Direct Input:** Paste HTML code directly into the Property Inspector.
*   **Local File:** Select an HTML file from your computer.
*   **Smart Preview:** Automatically generates a key icon based on your HTML content.
*   **AI Agents:** Let an AI agent show HTML on a key.
*   **Display Modes:** Choose between a clean popup window or your standard browser.

## Install

1.  Download the `.streamDeckPlugin` file from the [latest release](https://github.com/9h03n1x/htmlDisplayPlugin/releases/latest).
2.  Open the file. Stream Deck installs the plugin.

## Usage

1.  Drag the **Show HTML** action to a key.
2.  In the Property Inspector:
    *   Select **Content Source**: "Direct Input" or "Local File".
    *   Enter your HTML or select a file.
    *   Choose **Window Mode**.
3.  Press the key to open the content.

## Show Markdown

The **Show Markdown** action shows Markdown text or a Markdown file in a light or a dark theme.
Code blocks get colors when you write the language after the opening marks, for example ` ```js `.

## Window modes

| Setting          | Windows                                                  | macOS           |
| ---------------- | -------------------------------------------------------- | --------------- |
| Minimalist Popup | Chrome or Edge window without tabs, in the selected size | Default browser |
| Default Browser  | Default browser                                          | Default browser |

If Chrome and Edge are not available, the popup mode uses the default browser.

## Linked files

A local HTML file can load stylesheets, scripts and images from its folder and from the subfolders.
Use relative links. Files outside the folder are not available.

The page is available only on your computer. Other computers and other web pages cannot open it.

If the key shows an alert, the selected file is missing or no file is selected.

## AI agents

An AI agent can show HTML on a key in two ways.

|                          | Through Stream Deck                  | Directly to the plugin                       |
| ------------------------ | ------------------------------------ | -------------------------------------------- |
| Setup                    | The AI settings of Stream Deck 8.0   | A setup text from the settings of the key    |
| Access of the agent      | All keys and profiles                | Only the **Show HTML** keys that you select  |
| Your configured HTML     | The agent replaces it                | It stays, and the agent can show it again    |
| After a restart          | The page of the agent stays          | The key shows your configured HTML           |
| Isolation of the page    | None. Allow only apps that you trust | The page cannot read your other keys         |

### Through Stream Deck

The plugin describes the settings of its actions, so that an AI app can fill them in.
An AI app can write the HTML of a key or select a local file.
Turn on the AI app in the preferences of Stream Deck, on the **AI** tab.

### Directly to the plugin

The agent must support MCP over HTTP, and it must run on your computer.

1.  Select a **Show HTML** key, and turn on **Allow AI agents**.
2.  Enter a name for the key, for example `build-status`.
3.  Click **Copy agent setup**, and paste the text into your agent.
4.  Tell the agent what to show, for example: "Show the test results on build-status."

An open window shows the new page immediately. Otherwise the key shows an orange square, and you press the key to open the page.
Turn on **Open the window on push** if the window must open without a key press.

*   The key keeps the page of the agent until the next push, until the agent clears it, or until Stream Deck restarts.
*   After a restart, an agent can use a key when the Stream Deck showed that key at least once.
*   If two keys on different profiles have the same name, the agent uses the key that you showed last.
*   The page can load files from the internet, but it cannot read your other keys or local files.
*   If another program uses port 29117, enter a different port. Then copy the setup text again.

The setup text contains a secret token. Click **Replace token** to refuse all agents that have the old token.

## Requirements

* Stream Deck 8.0 or later
* Windows 10 or later, or macOS 12 or later

## Smart Previews

To set a custom icon for your key, add the following meta tag to your HTML:

```html
<meta name="sd-preview" content="./icon.png">
```

*   **Direct Input:** The content must be a base64 string (e.g., `data:image/png;base64,...`).
*   **Local File:** The content can be a relative path to an image file next to your HTML file.

Use only double or single quotes around the attribute values. The image types are PNG, JPEG, GIF, SVG and WebP.

If no meta tag is found, the plugin will generate a simple text preview.

## Info Display Template

Use [info-display-template.html](info-display-template.html) as a starting point for new popup-style “info displays”.

1. Set **Content Source** to **Local File**
2. Select `info-display-template.html`
3. Duplicate/edit it to create additional displays

## Development

1.  Install dependencies: `npm install`
2.  Build the plugin: `npm run build`
3.  Watch for changes: `npm run watch`
