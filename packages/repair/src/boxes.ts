// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

// Mending a line of the diagrams whose texts stand in boxes, with brackets
// that say which box it is.

import { coded, quoted } from "./texts.ts";

/**
 * What makes a box of a text, in a flowchart and in a mindmap. The longer ones
 * come first: `((` is not a `(` with another one in its text.
 */
const FLOWCHART_BOXES = String.raw`((( ))) | (( )) | ([ ]) | ( ) | [[ ]] | [( )] | {{ }} | { } | [/ /] | [/ \] | [\ /] | [\ \] | [ ]`;
const MINDMAP_BOXES = "(( )) | )) (( | ( ) | ) ( | {{ }} | [ ]";

/** A pattern for a text in any of these boxes. */
function boxed(boxes: string, text: string): string {
	return boxes
		.split(" | ")
		.map((box) => box.replaceAll(/[^ ]/gu, String.raw`\$&`).replace(" ", `(${text})`))
		.join("|");
}

/** A text whose own brackets and quotes are all in pairs. */
const PAIRED = String.raw`(?:"[^"]*"|\([^()[\]{}]*\)|\[[^()[\]{}]*\]|\{[^()[\]{}]*\}|[^"()[\]{}])+?`;

/**
 * The texts of a flowchart's line: in a box, up to the bracket after which the
 * box can be over, whatever is in between, and on an arrow.
 */
const FLOWCHART_TEXT = new RegExp(
	String.raw`(?<=[\p{L}\p{N}_])(?:${boxed(FLOWCHART_BOXES, PAIRED)}|${boxed(FLOWCHART_BOXES, ".+?")})` +
		String.raw`(?=\s*(?:$|[;&]|:::|[<xo]?(?:--|==|-\.|~~~)))|\|([^|]+)\|`,
	"gu",
);

const SUBGRAPH =
	/^(?<keyword>\s*subgraph\s+)(?:(?<id>[\p{L}\p{N}_-]+\s*\[)(?<title>.+)(?<end>\]\s*)|(?<name>.+))$/u;

function flowchart(line: string): string {
	const { keyword, id = "", title, end = "", name = "" } = SUBGRAPH.exec(line)?.groups ?? {};
	if (keyword !== undefined) {
		return keyword + id + quoted(title ?? name) + end;
	}
	return line.replaceAll(FLOWCHART_TEXT, (whole: string, ...texts: (string | undefined)[]) => {
		const text = texts.find((found) => found !== undefined) ?? "";
		return whole.replace(text, () => quoted(text));
	});
}

const MINDMAP_BOX = new RegExp(String.raw`^\s*[\w-]*(?:${boxed(MINDMAP_BOXES, PAIRED)})\s*$`, "u");

/** A line of a mindmap is one text, with or without a box around it. */
function mindmap(line: string): string {
	const [, ...texts] = MINDMAP_BOX.exec(line) ?? [];
	const text = texts.find(Boolean) ?? line;
	return line.replace(text, () => coded(text, /["()[\]{}]/gu));
}

export { flowchart, mindmap };
