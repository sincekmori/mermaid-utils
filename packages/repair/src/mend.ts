// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

// Mending the slip models make in Mermaid's syntax. It is nearly always the
// same one: a text holds a character that means something to Mermaid — a
// bracket, a colon — and stands there without the quotes it needs for that.
// So how the texts of a line are written is all that is mended, and a line that
// says nothing is left out where Mermaid wants a text. What a diagram says, its
// boxes and its arrows, is not guessed at: one that is wrong there stays
// unreadable.

import * as arrange from "./arrange.ts";
import { flowchart, mindmap } from "./boxes.ts";
import {
	coded,
	type Complaint,
	contentOf,
	isLeftOpen,
	lineOf,
	quoted,
	unwrapped,
} from "./texts.ts";

/**
 * The line with what stands between its `syntax` in quotes, numbers aside.
 * `syntax` captures all that it matches. What a line is indented by stays
 * before the quotes.
 */
function quotedBetween(line: string, syntax: RegExp): string {
	return line
		.split(syntax)
		.map((part, i) =>
			i % 2 === 1 || /^[\s\d.-]*$/u.test(part) ? part : part.replace(/\S.*$/u, quoted),
		)
		.join("");
}

/**
 * A message or a note of a sequence diagram — or, indented as they are, a line
 * of text that belongs to the one above it, where Mermaid wants all of it on
 * one.
 */
function sequence(line: string): string {
	// What is no part of a text here: the `#` of a comment, the colon of a time,
	// a semicolon with more of the text after it.
	const text = coded(line, /#(?!\w+;)|(?<=\d):(?=\d\d)|(?<!#\w+);(?=.*\S)/gu);
	return /^\S|^\s*(?:[a-z]|Note\s)|-[->x)]/u.test(line) ? text : `<br>${text.trim()}`;
}

/** A quadrant without a label, which Mermaid refuses. Without its line it is drawn just as empty. */
const EMPTY_QUADRANT = /^\s*quadrant-[1-4]\s*(?:-+|"")?\s*$/u;

/** A direction joined to the name of an XY chart. */
const JOINED_DIRECTION = /^(?<name>\s*xychart(?:-beta)?)-(?=(?:horizontal|vertical)\s*$)/u;

/** A title written as in front matter, with a colon that Mermaid does not take in the body of a diagram. */
const TITLE_COLON =
	/^(?<word>\s*(?:(?:pie|xychart(?:-beta)?)\s+(?:(?:showData|horizontal|vertical)\s+)?)?title)\s*:\s*(?<title>\S.*?)\s*$/u;

/** The mending of a kind's lines, with that of a title before it: it loses the colon and the quotes that came with it. */
function withTitle(
	mended: (line: string) => string | undefined,
	written: (title: string) => string = unwrapped,
): (line: string) => string | undefined {
	return (line) => {
		const { word, title } = TITLE_COLON.exec(line)?.groups ?? {};
		return word === undefined || title === undefined ? mended(line) : `${word} ${written(title)}`;
	};
}

/** The name of a section with its colons written as their codes. */
function section(line: string): string {
	return /^\s*section\s/u.test(line) ? coded(line, /:/gu) : line;
}

/** A point of a quadrant chart without the brackets around its place. */
const BARE_POINT = /(?<=:\s*)[\d.]+\s*,\s*[\d.]+(?=\s*$)/u;

/**
 * A line of a requirement diagram: the names in it in quotes where they are
 * more than a plain word, and the text of a field always.
 */
function requirement(line: string): string {
	return line
		.replace(
			/^(?<kind>\s*(?:\w*requirement|element|designConstraint)\s+)(?<name>[^"{]+?)(?=\s*(?::::\w+\s*)?\{)/iu,
			(_whole, kind: string, name: string) => kind + arrange.nameOf(name),
		)
		.replace(
			/^(?<field>\s*(?:id|text|type|docref)\s*:\s*)(?<text>[^"\s].*)$/iu,
			(_whole, field: string, text: string) => field + quoted(text),
		)
		.replace(
			/^(?<indent>\s*)(?<from>[^"]+?)(?=\s+(?:-\s+\w+\s+->|<-\s+\w+\s+-)\s)/u,
			(_whole, indent: string, from: string) => indent + arrange.nameOf(from),
		)
		.replace(/(?<=\s(?:-\s+\w+\s+->|<-\s+\w+\s+-)\s+)(?<to>[^"\s][^"]*?)(?=\s*$)/u, (to) =>
			arrange.nameOf(to),
		);
}

/** The arrows of a block diagram, each in two parts with the place for a text between them. */
const ARROWS: Record<string, string> = {
	"-->": "-- -->",
	"---": "-- ---",
	"==>": "== ==>",
	"-.->": "-. .->",
};

/**
 * A line of a block diagram with the text of an arrow where Mermaid has it, not
 * between bars as in a flowchart, and the text of a block in its box, not behind
 * its width.
 */
function block(line: string): string {
	return line
		.replaceAll(
			/"[^"]*"|(?<arrow>-->|---|==>|-\.->)\s*\|(?<text>[^|]+)\|/gu,
			(whole: string, arrow: string | undefined, text: string) =>
				arrow === undefined ? whole : (ARROWS[arrow] ?? "").replace(" ", () => ` ${quoted(text)} `),
		)
		.replaceAll(/(?<=^|\s)(?<id>\w+)(?<width>:\d+)\s+(?<text>"[^"]*")/gu, "$<id>[$<text>]$<width>");
}

/** What makes a card of a kanban board more than a text: an id with a box, or what is said of it. */
const CARD_SYNTAX = /\[|@\{/u;

interface Rules {
	/** A line with its texts written as Mermaid needs them, or nothing for one that is left out. */
	mended?: (line: string) => string | undefined;
	/** The lines Mermaid misreads without a word. */
	misread?: RegExp;
	/** The mending that takes more than a line. */
	arranged?: arrange.Arrange;
}

/** The kinds of diagram a slip was seen in, by Mermaid's names for them. */
const KINDS: Record<string, Rules | undefined> = {
	"flowchart-v2": { mended: flowchart, arranged: arrange.flowchart },
	quadrantChart: {
		mended: withTitle((line) =>
			EMPTY_QUADRANT.test(line)
				? undefined
				: quotedBetween(
						line.replace(BARE_POINT, "[$&]"),
						/(?<syntax>^\s*(?:[xy]-axis|quadrant-\d)\s+|\s*-->\s*|\s*:\s*\[.*$)/u,
					),
		),
		misread: TITLE_COLON,
	},
	pie: { mended: withTitle((line) => line), misread: TITLE_COLON },
	xychart: {
		mended: withTitle(
			(line) =>
				JOINED_DIRECTION.test(line)
					? line.replace(JOINED_DIRECTION, "$<name> ")
					: quotedBetween(
							line,
							/^\s*title\s/u.test(line)
								? /(?<syntax>^\s*title\s+)/u
								: /(?<syntax>^\s*(?:[xy]-axis|bar|line)\s+|\s*-?[\d.]+\s*-->.*$|\s*[[\],]\s*)/u,
						),
			quoted,
		),
	},
	// A section's name is over at its first colon, and what follows is an event of
	// the period above. `title: Tea` is a period named "title".
	timeline: {
		mended: withTitle((line) => coded(section(line), /(?<=\d):(?=\d\d)/gu)),
		misread: /^\s*(?:section\s.*:|title\s*:\s*\S)/u,
	},
	// `title: Tea` is a task here, as `title: 3: Ann` is meant to be one.
	journey: {
		mended: withTitle(section),
		misread: /^\s*title\s*:\s*(?!\d+\s*(?::|$))\S/u,
	},
	// Of `Costs (2026)` only "2026" is left, in a round box: before its first
	// bracket is more than the one word that can name a box.
	mindmap: {
		mended: mindmap,
		misread: /^\s*(?!\s|::|[\w-]*[([{)]).*[([{].*[^"][)\]}]\s*$/u,
	},
	// Of the task `Draft: text` only "Draft" is left. A task's name is over at the
	// colon that has a space before it. `title: Tea` is a task here that Mermaid
	// complains of, and one with dates is drawn as it was meant.
	gantt: {
		mended: withTitle((line) => line.replace(/^.*?\S(?=\s+:)/u, (name) => coded(name, /:/gu))),
		misread: /:.*\s:|^\s*title\s+:/u,
	},
	// Of the message `See #7` only "See" is left: a `#` begins a comment there,
	// if not a colour.
	sequence: {
		mended: sequence,
		misread: /^(?!\s*(?:#|%%|rect\b|box\b)).*#(?!\w+;)/u,
		arranged: arrange.sequence,
	},
	// A member is over at its second colon: `Day : 09:30`.
	classDiagram: {
		mended: (line) =>
			line.replace(
				/^(?<head>(?:[^":]|"[^"]*")*:(?!:))(?<text>.*)$/u,
				(_whole, head: string, text: string) => head + coded(text, /:/gu),
			),
	},
	stateDiagram: { arranged: arrange.state },
	requirement: { mended: requirement, arranged: arrange.requirement },
	packet: {
		mended: withTitle((line) =>
			line.replace(
				/^(?<bits>\s*(?:\d+(?:\s*-\s*\d+)?|\+\d+)\s*:\s*)(?<text>[^"\s].*)$/u,
				(_whole, bits: string, text: string) => bits + quoted(text),
			),
		),
		misread: TITLE_COLON,
	},
	// Of `B -->|No| C` a box "|No|" is made.
	block: { mended: block, misread: /(?:-->|---|==>|-\.->)\s*\|/u },
	sankey: {
		mended: (line) =>
			line
				.trim()
				.replaceAll(/"(?:[^"]|"")*"|\s*,\s*/gu, (part) => (part.startsWith('"') ? part : ",")),
		arranged: arrange.sankey,
	},
	treemap: {
		mended: withTitle((line) => line),
		misread: TITLE_COLON,
		arranged: arrange.treemap,
	},
	// Of the card `Ship (today)` only "today" is left, as in a mindmap.
	kanban: {
		mended: (line) => (CARD_SYNTAX.test(line) ? line : coded(line, /["(){}]/gu)),
		misread: /^\s*(?!\s|[\w-]*\()[^[\]{}]*\(.*\)\s*$/u,
		arranged: arrange.kanban,
	},
};

/**
 * The diagram with the lines mended that Mermaid complained of, or would
 * misread.
 */
function mend(source: string, kind: string, complaints: readonly Complaint[] = []): string {
	const rules = KINDS[kind];
	if (!rules) {
		return source;
	}
	const { mended, misread, arranged } = rules;
	// A block left open is no slip of a text: its line is not mended for it.
	const wrong = new Set(
		complaints
			.filter((complaint) => !isLeftOpen(complaint))
			.map((complaint) => lineOf(source, complaint)),
	);
	const rearranged = arranged?.(source, wrong, complaints) ?? source;
	if (rearranged !== source) {
		// The complaints are of lines that stand elsewhere now.
		return mend(rearranged, kind);
	}
	const lines = source.split("\n");
	// Above the line that names its kind, a diagram has its settings, such as
	// `sequence:`. The kind is compared as text: it is no pattern.
	const start = lines.findIndex((line) => {
		const rest = line.trimStart();
		return rest.startsWith(kind) && !/^\w*:/u.test(rest.slice(kind.length));
	});
	return (
		lines
			.flatMap((line, i) => {
				const text = contentOf(line);
				if (!wrong.has(i) && !(i >= start && misread?.test(text) === true)) {
					return [line];
				}
				const written = mended === undefined ? text : mended(text);
				return written === undefined ? [] : [written + line.slice(text.length)];
			})
			.join("\n")
			// What goes on from the line above is on one line with it again.
			.replaceAll(/\r?\n<br>/gu, "<br>")
	);
}

export { mend };
