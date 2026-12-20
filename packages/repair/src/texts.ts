// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

// What the mending has in common: lines, and texts written so that Mermaid
// takes every character of them for a character.

/** A place in a source that Mermaid complained of: one of the `diagnostics` of the error it throws. */
interface Complaint {
	range: { start: number };
	/** Mermaid's name for what is wrong there. */
	code?: string;
}

/**
 * Mermaid's names for a block that is still open where the text ends: a
 * subgraph, a `loop` or an `alt`, the body of a class, a namespace, a
 * composite state.
 */
const LEFT_OPEN = new Set([
	"UNCLOSED_SUBGRAPH",
	"UNCLOSED_BLOCK",
	"UNCLOSED_BODY",
	"UNCLOSED_NAMESPACE",
	"UNCLOSED_COMPOSITE",
]);

/** Whether a complaint is of a block left open, and of no text. */
function isLeftOpen({ code }: Complaint): boolean {
	return code !== undefined && LEFT_OPEN.has(code);
}

/** The number of the line a complaint is of, counted from 0. */
function lineOf(source: string, { range }: Complaint): number {
	return source.slice(0, range.start).split("\n").length - 1;
}

/**
 * A line of a source split at `\n`, without the carriage return that ends it
 * where the line ends of Windows are used.
 */
function contentOf(line: string): string {
	return line.replace(/\r$/u, "");
}

/** The line end of a text: Windows's, or the one of everywhere else. */
function lineEndOf(text: string): string {
	return text.includes("\r\n") ? "\r\n" : "\n";
}

/**
 * A text that begins and ends with a quote, but with those of two of its words:
 * `"Fast" or "cheap"`. A quote that opens a word has no letter before it, and
 * one that closes it no space: the first two of `"The "fast" van"` are around
 * no word, and neither are the last two of `"Up 5" in ארה"ב"`.
 */
const QUOTED_WORDS =
	/^(?=(?<quote>["']))(?:(?<![\p{L}\p{N}])\k<quote>(?:(?!\k<quote>).)+(?<!\s)\k<quote>(?:(?!\k<quote>).)*){2,}$/u;

/** The text without the quotes around all of it, if it has any of these. */
function unwrapped(text: string, quotes = `"'`): string {
	const quote = text.charAt(0);
	return text.length > 1 &&
		quotes.includes(quote) &&
		text.endsWith(quote) &&
		!QUOTED_WORDS.test(text)
		? text.slice(1, -1).replaceAll(`\\${quote}`, quote)
		: text;
}

/** The text in quotes, where any character is a character. */
function quoted(text: string): string {
	return `"${unwrapped(text.trim(), '"').replaceAll(/\\?"/gu, "#quot;")}"`;
}

/**
 * The text with some of its characters written as their codes, for where
 * Mermaid knows no quotes.
 */
function coded(text: string, characters: RegExp): string {
	return text.replaceAll(characters, (character) => `#${character.codePointAt(0)};`);
}

export { coded, contentOf, isLeftOpen, lineEndOf, lineOf, quoted, unwrapped };
export type { Complaint };
