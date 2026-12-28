# HTMLDisplay Stream Deck Plugin

This plugin allows you to display custom HTML content in a minimalist popup window or your default browser.

## Features

*   **Direct Input:** Paste HTML code directly into the Property Inspector.
*   **Local File:** Select an HTML file from your computer.
*   **Smart Preview:** Automatically generates a key icon based on your HTML content.
*   **Display Modes:** Choose between a clean popup window or your standard browser.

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

## AI apps

Stream Deck 8.0 can let AI apps configure keys.
The plugin describes the settings of its actions, so that an AI app can fill them in.
An AI app can select a local file or write the HTML of a key. Allow only apps that you trust.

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
