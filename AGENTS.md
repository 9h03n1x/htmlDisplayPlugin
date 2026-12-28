# Code rules

These rules apply to all contributors and reviewers, human and AI.
The plugin code is in `htmldisplay/`. Run all commands there.
Run `npm run check` before you say that a change is complete.

## Structure

- `src/plugin.ts` registers the actions and connects to Stream Deck. Keep other logic out of it.
- `src/actions/` contains one class for each action. An action translates Stream Deck events to calls of shared modules.
- `src/managers/` contains long-lived services, such as the local server.
- `src/utils/` contains helpers without state.
- `com.nicco-hagedorn.htmldisplay.sdPlugin/` contains the manifest, the images and the settings pages.
- Do not edit `bin/`. The build writes it.

## TypeScript

- Do not use `any`, `@ts-ignore` or a non-null assertion. Narrow the type instead.
- Treat settings as untrusted input. Each setting can be absent or empty, because Stream Deck stores no defaults.
- If you must disable a lint rule, disable it for one line and give the reason.
- Write a comment only to explain why the code does something. Delete dead code.

## Stream Deck

- Do not change a published UUID. Users lose their configured keys when a UUID changes.
- Call `showAlert()` and write a log entry when a key press fails.
- Use `streamDeck.logger` for logs. Do not log user content.
- Make each feature work on Windows and macOS, or document the difference.

## Local server

- Bind the server to the loopback address only.
- Serve only the content that the user selected, and the files in its folder.
- Check the resolved path, not the requested path, before you read a file.
- Treat each request as hostile. A web page in the browser of the user can send requests to the server.

## Tests

- Test behavior through public functions. Do not test private fields.
- Add a test that fails without your correction for each corrected defect.
- Do not skip a test to make the checks pass.

## Review

Review in this order: correctness, security, behavior on both systems, tests, clarity.
Existing code that breaks a rule is a defect. Correct it in a separate change.
