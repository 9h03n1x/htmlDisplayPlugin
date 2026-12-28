# Contribute to Info Display

## Set up

You need Node.js 24 and Google Chrome. The tests of the settings pages start Chrome. You need the Stream Deck software 8.0 or later to run the plugin.

```sh
cd htmldisplay
npm ci
npm run build
npx streamdeck link com.nicco-hagedorn.htmldisplay.sdPlugin
npm run watch
```

`npm run watch` builds the plugin and restarts it after each change.

## Make a change

1. Create a branch from `main`.
2. Make one logical change. Obey the [code rules](AGENTS.md).
3. Add or update a test for each changed behavior.
4. Run `npm run check` in `htmldisplay`.
5. Open a pull request, and fill in the template.

`npm run check` runs the format check, the linter, the type check, the tests, the build and the Elgato validation.
GitHub runs the same checks on Windows, macOS and Linux.
`npm run format` corrects the format.

## Make a release

1. Increase `Version` in `manifest.json`. Do not change it for other pull requests.
2. After the merge, run `npm run package` in `htmldisplay` on `main`. The command runs all checks and writes the package to `release/`.
3. Install the package, and test each action on a Stream Deck.
4. Create a GitHub release with the tag `v<version>`, and attach the package.

The packaging ignores the Elgato validation, because the validation does not accept Stream Deck 8.0 yet.
`npm run check` already validates all other rules.

## Declare AI use

You can use AI tools. State which parts an AI tool wrote in the pull request.
A person must review and understand each change before the merge.
