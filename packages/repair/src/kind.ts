// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

// The name a diagram's kind has in its first line.

/** The names of the kinds of diagram, by their letters alone. */
const NAMES = new Map(
	"graph flowchart sequenceDiagram classDiagram stateDiagram erDiagram quadrantChart gantt mindmap timeline journey gitGraph pie xychart"
		.split(" ")
		.map((name) => [name.toLowerCase(), name]),
);

/** What names the kind of a diagram: the first word below its front matter, its `%%` lines and empty ones. */
const NAME =
	/^(?<above>(?:---[ \t]*\r?\n[^]*?\n---[ \t]*\r?\n)?(?:[ \t]*(?:%%.*)?\r?\n)*[ \t]*)(?<name>[a-z-]+?)(?<version>-v2|-beta)?(?![\w-])/iu;

/**
 * The source with the kind of its diagram named as Mermaid names it, where the
 * name is that one but for its hyphens and capitals: `quadrant-chart`.
 */
function named(source: string): string {
	const { above = "", name = "", version = "" } = NAME.exec(source)?.groups ?? {};
	const known = NAMES.get(name.replaceAll("-", "").toLowerCase());
	return known === undefined
		? source
		: above + known + version.toLowerCase() + source.slice((above + name + version).length);
}

export { named };
