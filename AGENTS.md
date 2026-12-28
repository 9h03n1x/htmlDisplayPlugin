# Code rules

These rules apply to all contributors and reviewers, human and AI.
The plugin code is in `htmldisplay/`. Run all commands there.
Run `npm run check` before you say that a change is complete.

## Structure

- `src/plugin.ts` registers the actions and connects to Stream Deck. Keep other logic out of it.
- `src/actions/` contains the actions. `PageAction` holds the shared behavior. A subclass only converts its settings to a page.
- `src/content/` creates pages from settings. A `Page` reads its content again for each request.
- `src/server/` serves pages to local windows. It finds a page only through the `PageProvider` interface.
- `src/agent/` lets AI agents push pages. `AgentDisplays` finds the keys, and `AgentAccess` runs the MCP server.
- `src/preview/` creates key images.
- `src/window/` opens browser windows.
- `tests/` contains one test file for each module. `plugin.test.ts` starts the built plugin with a simulated Stream Deck.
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
- Mark a page as untrusted when its content comes from another program. The server then isolates it.
- Keep the agent server on a port of its own, so that a displayed page never shares its origin.
- Do not log the token of the agent server.
- Treat each request as hostile. A web page in the browser of the user can send requests to the server.

## Tests

- Test behavior through public functions. Do not test private fields.
- Add a test that fails without your correction for each corrected defect.
- Do not skip a test to make the checks pass.

## Review

Review in this order: correctness, security, behavior on both systems, tests, clarity.
Existing code that breaks a rule is a defect. Correct it in a separate change.
