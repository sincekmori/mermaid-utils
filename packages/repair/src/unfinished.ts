// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

// A diagram that is still being written. Its last line may be half a line, a
// block it has just opened has nothing in it yet, and the blocks it is in are
// not closed. None of that is a slip: it is left out or closed, so that what
// there is can be drawn.

import { type Complaint, contentOf, lineOf } from "./texts.ts";

/**
 * The lines of a source that are written to their end: all of it up to its
 * last line end. What follows that may be half a line.
 */
function wholeLines(source: string): string {
	return source.slice(0, source.lastIndexOf("\n") + 1);
}

/**
 * The text, which ends with a line end, with the blocks closed that Mermaid
 * said are left open. A block opened in the last line has nothing in it yet,
 * and is left out. What a `{` opened a `}` closes, and `end` everything else.
 */
function closed(text: string, open: readonly Complaint[]): string {
	const lineEnd = text.endsWith("\r\n") ? "\r\n" : "\n";
	const lines = text
		.split("\n")
		.slice(0, -1)
		.map((line) => contentOf(line));
	const openers = new Set(open.map((complaint) => lineOf(text, complaint)));
	// The last line that has something of the diagram: after it, there are only
	// empty lines and blocks that were opened.
	const written = lines.findLastIndex((line, i) => line.trim() !== "" && !openers.has(i)) + 1;
	// The block opened last is closed first.
	const closers = lines
		.slice(0, written)
		.flatMap((line, i) => (openers.has(i) ? [line.trimEnd().endsWith("{") ? "}" : "end"] : []))
		.toReversed();
	return [...lines.slice(0, written), ...closers].map((line) => line + lineEnd).join("");
}

export { closed, wholeLines };
