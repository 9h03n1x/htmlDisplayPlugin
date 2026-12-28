import streamDeck from "@elgato/streamdeck";
import { HtmlAction } from "./actions/html-action";
import { MarkdownAction } from "./actions/markdown-action";
import { ConfiguredPages } from "./content/configured-pages";
import { ContentServer } from "./server/content-server";

streamDeck.logger.setLevel("info");

const pages = new ConfiguredPages();
const server = new ContentServer({ pages });

streamDeck.actions.registerAction(new HtmlAction(server, pages));
streamDeck.actions.registerAction(new MarkdownAction(server, pages));

await streamDeck.connect();
