// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

// Mending that a line alone does not decide: a title that belongs to the front
// matter, a total that says once more what its parts add up to, a name that is
// declared elsewhere. Each of these says the same as before, or leaves the
// source as it is: a text is left out only where the rest of the diagram says it.

import { coded, type Complaint, contentOf, lineEndOf, quoted } from "./texts.ts";

/** A source with its lines arranged as Mermaid needs them. `wrong` has the numbers of the lines complained of. */
type Arrange = (
	source: string,
	wrong: ReadonlySet<number>,
	complaints: readonly Complaint[],
) => string;

/** The source with these lines in the place of its own, which have no line ends. */
function withLines(source: string, lines: readonly string[]): string {
	return lines.join(lineEndOf(source));
}

function linesOf(source: string): string[] {
	return source.split("\n").map((line) => contentOf(line));
}

/**
 * The lines with a title in their front matter. Where that has a title,
 * Mermaid refuses the second one, so that neither is lost.
 */
function titled(lines: readonly string[], title: string): string[] {
	const entry = `title: ${JSON.stringify(title)}`;
	return lines[0]?.startsWith("---")
		? ["---", entry, ...lines.slice(1)]
		: ["---", entry, "---", ...lines];
}

/** Whether two numbers are the same but for what adding up fractions leaves. */
function same(a: number, b: number): boolean {
	return Math.abs(a - b) < 1e-6;
}

function sum(numbers: readonly number[]): number {
	let total = 0;
	for (const number of numbers) {
		total += number;
	}
	return total;
}

/** A title in the body of a flowchart, as other kinds of diagram have it. */
const TITLE = /^\s*title:\s*(?:"(?<inside>[^"]+)"|(?<bare>\S.*?))\s*$/u;

/**
 * A flowchart with the title that Mermaid complained of moved to the front
 * matter, the one place where a flowchart can have it. Below a subgraph the
 * title may be that one's, and stays.
 */
const flowchart: Arrange = (source, wrong) => {
	const lines = linesOf(source);
	const i = lines.findIndex((line, at) => wrong.has(at) && TITLE.test(line));
	const { inside, bare } = TITLE.exec(lines[i] ?? "")?.groups ?? {};
	const title = inside ?? bare;
	return title === undefined || lines.slice(0, i).some((line) => /^\s*subgraph\b/u.test(line))
		? source
		: withLines(source, titled(lines.toSpliced(i, 1), title));
};

/**
 * A sequence diagram without the `break` of a program: one that stands alone
 * right before the `end` or the `else` of the block it is in. Mermaid takes it
 * for a block of its own, so that the block around it has no end.
 */
const sequence: Arrange = (source, _wrong, complaints) => {
	const unbalanced = complaints.some(
		({ code }) => code === "UNCLOSED_BLOCK" || code === "UNEXPECTED_SECTION",
	);
	return unbalanced
		? source.replaceAll(/^[ \t]*break[ \t]*\r?\n(?=\s*(?:end|else|and|option)\b)/gmu, "")
		: source;
};

/** A name in the states of a transition, or one that is given a text, with hyphens in it. */
const HYPHENATED = /[\p{L}\p{N}_]+(?:-[\p{L}\p{N}_]+)+/gu;

function aliasOf(name: string): string {
	return name.replaceAll("-", "_");
}

/**
 * A state diagram whose states have hyphens in their names, which Mermaid
 * takes in a text alone: each gets a name without them and keeps its own as
 * its text. A name that is also used where Mermaid did not complain, or whose
 * new name is taken, stays.
 */
const state: Arrange = (source, wrong) => {
	const lines = linesOf(source);
	const start = lines.findIndex((line) => /^\s*stateDiagram/u.test(line));
	// What stands before the colon: after it there is a text.
	const heads = lines.map((line) => /^[^:]*/u.exec(line)?.[0] ?? "");
	const names = new Set(
		heads.flatMap((head, i) => (wrong.has(i) ? [...head.matchAll(HYPHENATED)].flat() : [])),
	);
	const usedElsewhere = [...names].some(
		(name) =>
			source.includes(aliasOf(name)) ||
			heads.some((head, i) => !wrong.has(i) && head.includes(name)),
	);
	if (names.size === 0 || usedElsewhere || start === -1) {
		return source;
	}
	return withLines(source, [
		...lines.slice(0, start + 1),
		...[...names].map((name) => `\tstate "${name}" as ${aliasOf(name)}`),
		...lines
			.slice(start + 1)
			.map((line, i) =>
				wrong.has(i + start + 1)
					? (heads[i + start + 1] ?? "").replaceAll(HYPHENATED, aliasOf) +
						line.slice(heads[i + start + 1]?.length)
					: line,
			),
	]);
};

/** A name as a requirement diagram takes it: in quotes, where it is more than one plain word. */
function nameOf(name: string): string {
	return /^\w+$/u.test(name) ? name : quoted(name);
}

/** A requirement or an element: its name, and what its body says. */
const REQUIREMENT =
	/^\s*(?:\w*requirement|element|designConstraint)\s+(?:"(?<inside>[^"]+)"|(?<bare>[^"{\n]+?))\s*(?::::\w+\s*)?\{(?<body>[^}]*)\}/gimu;
const RELATION =
	/^(?<indent>\s*)(?<from>"[^"]+"|[^"\s]+)(?<relation>\s+(?:-\s+\w+\s+->|<-\s+\w+\s+-)\s+)(?<to>"[^"]+"|[^"\s]+)\s*$/u;

/**
 * A requirement diagram whose relations name requirements by their ids.
 * Mermaid knows them by their names alone, and leaves such a relation out
 * without a word.
 */
const requirement: Arrange = (source) => {
	const names = new Set<string>();
	const ids = new Map<string, string[]>();
	for (const { groups } of source.matchAll(REQUIREMENT)) {
		const name = groups?.inside ?? groups?.bare ?? "";
		const id = /^\s*id\s*:\s*"?(?<id>[^"\n]+?)"?\s*$/imu.exec(groups?.body ?? "")?.groups?.id;
		names.add(name);
		if (id !== undefined) {
			ids.set(id, [...(ids.get(id) ?? []), name]);
		}
	}
	const named = (side: string): string => {
		const bare = side.replaceAll('"', "");
		const [name, ...others] = ids.get(bare) ?? [];
		return names.has(bare) || name === undefined || others.length > 0 ? side : nameOf(name);
	};
	return withLines(
		source,
		linesOf(source).map((line) => {
			const { indent = "", from, relation = "", to } = RELATION.exec(line)?.groups ?? {};
			return from === undefined || to === undefined
				? line
				: indent + named(from) + relation + named(to);
		}),
	);
};

/** The fields of a row of a Sankey diagram: in quotes, with any comma, or without. */
const FIELDS = /"(?:[^"]|"")*"|[^",]+/gu;

/**
 * A Sankey diagram without the rows Mermaid complained of that have a node and
 * its total, where the flows out of it or into it add up to that: the node is
 * drawn with it. Any other total says something more, and stays.
 */
const sankey: Arrange = (source, wrong) => {
	const lines = linesOf(source);
	const rows = lines.map((line) => [...line.matchAll(FIELDS)].map(([field]) => field.trim()));
	const flowsOf = (node: string, side: number): number =>
		sum(rows.flatMap((row) => (row.length === 3 && row[side] === node ? [Number(row[2])] : [])));
	const isTotal = (row: readonly string[]): boolean => {
		const [node = "", total = ""] = row;
		return (
			row.length === 2 &&
			total !== "" &&
			[0, 1].some((side) => same(flowsOf(node, side), Number(total)))
		);
	};
	const kept = lines.filter((_line, i) => !(wrong.has(i) && isTotal(rows[i] ?? [])));
	return kept.length === lines.length ? source : withLines(source, kept);
};

/** An entry of a treemap: a name, in quotes or not, and its value, if it has one. */
const ENTRY =
	/^(?<indent>\s*)(?:"(?<inside>[^"]*)"|(?<bare>[^"\s].*?))\s*(?::\s*(?<value>\d+(?:\.\d+)?))?\s*$/u;

/**
 * A treemap with its names in quotes, without the word `section`, and without
 * the values of entries that have others in them: Mermaid adds those up
 * itself, and would count such a value once more. Where the parts add up to
 * another value than the one written, it is not known which one is meant, and
 * the treemap stays.
 */
const treemap: Arrange = (source, wrong) => {
	const lines = linesOf(source);
	const entries = lines.flatMap((line, at) => {
		const { indent = "", inside, bare = "", value } = ENTRY.exec(line)?.groups ?? {};
		if (inside === undefined && !(wrong.has(at) && bare !== "")) {
			return [];
		}
		const name = inside ?? (value === undefined ? bare.replace(/^section\s+/u, "") : bare);
		return [{ at, depth: indent.length, indent, name, value }];
	});
	type Entry = (typeof entries)[number];
	const within = (entry: Entry): Entry[] => {
		const below = entries.slice(entries.indexOf(entry) + 1);
		const end = below.findIndex(({ depth }) => depth <= entry.depth);
		return end === -1 ? below : below.slice(0, end);
	};
	/** What the entries right below one add up to. */
	const partsOf = (entry: Entry): number => {
		const parts = within(entry);
		const depth = Math.min(...parts.map((part) => part.depth));
		return sum(
			parts
				.filter((part) => part.depth === depth)
				.map((part) => (part.value === undefined ? partsOf(part) : Number(part.value))),
		);
	};
	const totals = entries.filter(
		(entry) => entry.value !== undefined && entry.depth > 0 && within(entry).length > 0,
	);
	if (totals.some((entry) => !same(Number(entry.value), partsOf(entry)))) {
		return source;
	}
	const arranged = new Map(
		entries
			.filter((entry) => wrong.has(entry.at) || totals.includes(entry))
			.map((entry) => [
				entry.at,
				entry.indent +
					quoted(entry.name) +
					(entry.value === undefined || totals.includes(entry) ? "" : `: ${entry.value}`),
			]),
	);
	return arranged.size === 0
		? source
		: withLines(
				source,
				lines.map((line, i) => arranged.get(i) ?? line),
			);
};

/** The text of a card or a column, its brackets no box. */
function cardText(text: string): string {
	return coded(text.trim(), /["()[\]{}]/gu);
}

/**
 * A kanban board in the words of other diagrams, which Mermaid takes for cards:
 * the line `board`, a `title`, a `section` for each column, and cards side by
 * side with `|` between them. `board` right below the first line is what tells
 * it from a board of Mermaid's own. The title is kept in the front matter,
 * though Mermaid shows none with a board.
 */
const kanban: Arrange = (source) => {
	const lines = linesOf(source);
	const start = lines.findIndex((line) => line.trim() === "kanban");
	const body = lines.slice(start + 1).filter((line) => line.trim() !== "");
	const [board, first = "title "] = body;
	if (start === -1 || board?.trim() !== "board" || !/^\s*(?:title|section)\s/u.test(first)) {
		return source;
	}
	const columns = body.slice(1).flatMap((line) => {
		const { word, rest = "" } =
			/^\s*(?<word>title|section)\s+(?<rest>.*)$/u.exec(line)?.groups ?? {};
		if (word !== undefined) {
			return word === "section" ? [`\t${cardText(rest)}`] : [];
		}
		return line.split(/\s\|\s/u).map((card) => `\t\t${cardText(card)}`);
	});
	const arranged = [
		...lines.slice(0, start + 1),
		...columns,
		...(source.endsWith("\n") ? [""] : []),
	];
	const title = /^\s*title\s+(?<title>.*\S)\s*$/mu.exec(body.join("\n"))?.groups?.title;
	return withLines(source, title === undefined ? arranged : titled(arranged, title));
};

export { flowchart, kanban, nameOf, requirement, sankey, sequence, state, treemap };
export type { Arrange };
