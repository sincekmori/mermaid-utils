// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

// The title a diagram has in its front matter. That is YAML, where a text with
// a quote or a colon in it needs quotes around it.

import { type Complaint, lineOf, unwrapped } from "./texts.ts";

function entryOf(title: string): string {
	return `title: ${JSON.stringify(title)}`;
}

/**
 * The lines with a title in their front matter. Where that has a title,
 * Mermaid refuses the second one, so that neither is lost.
 */
function titled(lines: readonly string[], title: string): string[] {
	return lines[0]?.startsWith("---")
		? ["---", entryOf(title), ...lines.slice(1)]
		: ["---", entryOf(title), "---", ...lines];
}

const TITLE = /^(?<indent>\s*)title\s*:\s+(?<title>\S.*?)(?<end>\s*)$/u;

/** The source with the title that Mermaid complained of written as YAML needs it. */
function withSoundTitle(source: string, complaints: readonly Complaint[]): string {
	const wrong = new Set(complaints.map((complaint) => lineOf(source, complaint)));
	return source
		.split("\n")
		.map((line, i) => {
			const { indent = "", title, end = "" } = TITLE.exec(line)?.groups ?? {};
			return title === undefined || !wrong.has(i) ? line : indent + entryOf(unwrapped(title)) + end;
		})
		.join("\n");
}

export { titled, withSoundTitle };
