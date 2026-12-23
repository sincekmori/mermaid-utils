// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

// The Mermaid diagrams in a Markdown text, such as a model's reply: found in
// it, and repaired where they stand.

import { fromMarkdown } from "mdast-util-from-markdown";

import {
	type DiagramRepair,
	type DrawOptions,
	type RenderOptions,
	repairDiagram,
} from "./diagram.ts";
import { contentOf, lineEndOf } from "./texts.ts";

/** The first line of a diagram, which names its kind. */
const FIRST_LINE =
	/(?:(?:graph|flowchart) +(?:TB|TD|BT|RL|LR)\b.*|(?:sequence|class|state|er)Diagram(?:-v2)?|quadrantChart|gantt|mindmap|timeline|journey|gitGraph:?|pie(?: showData)?(?: title\b.*)?|xychart(?:-beta)?(?: horizontal)?) *\r?\n/u;

/**
 * Front matter as Mermaid reads it, by the keys it knows. Mermaid draws a
 * diagram below any text between two `---` lines and drops that text without a
 * word, so prose between two rules must not be taken for it.
 */
const FRONT_MATTER =
	/---[ \t]*\r?\n(?:title|config|displayMode):.*\r?\n(?:(?:(?:title|config|displayMode):|[ \t]).*\r?\n|\r?\n)*---[ \t]*\r?\n/u;

/**
 * A diagram's source without the fence that would say so: models leave it out
 * at times. It begins the text or stands below an empty line, and reaches to
 * the end of the text. Above its first line it may have front matter, lines of
 * `%%`, such as a directive `%%{init: …}%%` or a comment, and empty lines.
 * Every line below the first is indented, and there is one — prose would not be.
 */
const BARE_DIAGRAM = new RegExp(
	[
		String.raw`(?<=^|(?:^|\n)[ \t]*\r?\n)(?=\S)`,
		`(?:${FRONT_MATTER.source})?`,
		String.raw`(?:(?:%%.*|[ \t]*)\r?\n)*`,
		FIRST_LINE.source,
		String.raw`(?:[ \t]*\r?\n)*[ \t]+\S.*(?:\r?\n(?:[ \t].*)?)*$`,
	].join(""),
	"u",
);

/** A fence, or what may be one: a text with a fence says itself what is a diagram. */
const FENCE = /```|^ {0,3}~~~/mu;

/**
 * The text with the fence its diagram may lack, for `bare`. One that is never
 * closed reaches to the end of the text, so this holds for a text that is
 * still being written, too.
 */
function withFence(text: string): string {
	return FENCE.test(text)
		? text
		: text.replace(BARE_DIAGRAM, (diagram) => `\`\`\`mermaid${lineEndOf(text)}${diagram}`);
}

/** Repairing each diagram with a function of the caller's own, such as one that keeps what it has drawn. */
interface RepairOptions<Drawing> {
	/** `unfinished` is the option of `repairDiagram`: whether the diagram is still being written. */
	repair: (
		source: string,
		unfinished: boolean,
	) => DiagramRepair<Drawing> | PromiseLike<DiagramRepair<Drawing>>;
}

/** What of a Markdown text is a diagram, and whether the text is written to its end. */
interface MarkdownOptions {
	/**
	 * Also a diagram without its fence, which is given one if Mermaid draws it.
	 * Such a diagram is known by what it looks like, and a text that is none
	 * can look like one: without this, only a block of Mermaid code is a diagram.
	 */
	bare?: boolean;
	/**
	 * The text is not written to its end yet. The diagram it ends in, if its
	 * fence is not closed, is repaired as `repairDiagram` repairs an
	 * `unfinished` one, and stays in the text as it is written so far.
	 */
	unfinished?: boolean;
}

/** A diagram as it stands in a Markdown text. */
interface MarkdownDiagram {
	/**
	 * Its source, without its fence and off the margin of a list or a quote
	 * around it. Of a diagram that is not closed, it ends with the line end of
	 * its last line if that is written, as `unfinished` reads it.
	 */
	source: string;
	/**
	 * Whether nothing more is written to it: its fence is closed, or the text
	 * goes on below it. A text that is still being written can only end in one
	 * that is not.
	 */
	closed: boolean;
}

/** What became of a Markdown text and of the diagrams in it. */
interface MarkdownRepair<Drawing> {
	/**
	 * The text with every diagram written as it was drawn. Nothing else of it
	 * changes: it is the text given where no diagram had to.
	 */
	markdown: string;
	/** What became of each diagram, in the order they stand in the text. */
	diagrams: DiagramRepair<Drawing>[];
}

type Block = ReturnType<typeof fromMarkdown>["children"][number];
type Code = Extract<Block, { type: "code" }>;

/** A block of Mermaid code in a text. */
interface Found {
	block: Code;
	closed: boolean;
}

/** The blocks of Mermaid code among these and inside of them. */
function mermaidIn(blocks: Block[]): Code[] {
	return blocks.flatMap((block) => {
		if (block.type === "code") {
			return block.lang === "mermaid" ? [block] : [];
		}
		return "children" in block ? mermaidIn(block.children) : [];
	});
}

/** The blocks of Mermaid code in a text, in the order they stand in it. */
function found(text: string): Found[] {
	// No text without the word has a diagram: most are not even read as Markdown.
	if (!text.includes("mermaid")) {
		return [];
	}
	/** Where each fence of the text begins: a block that is closed has two. */
	const fences: number[] = [];
	const { children } = fromMarkdown(text, {
		mdastExtensions: [
			{
				enter: {
					codeFencedFenceSequence: (token): void => {
						fences.push(token.start.offset);
					},
				},
			},
		],
	});
	return mermaidIn(children).map((block) => {
		const [start, end] = [block.position?.start.offset ?? 0, block.position?.end.offset ?? 0];
		const own = fences.filter((fence) => fence >= start && fence < end);
		// Below a block the text ends in, there is at most the margin of a quote.
		return { block, closed: own.length > 1 || /[^\s>]/u.test(text.slice(end)) };
	});
}

/** How many lines of a text are written to their end. */
function lineEndsIn(text: string): number {
	return text.split("\n").length - 1;
}

/**
 * The source of a block that is not closed, as far as it is written. A block's
 * value has no line end after its last line, written to its end or not: the
 * text says which, by the lines it has from the block's fence on.
 */
function written(text: string, { value, position }: Code): string {
	const whole = lineEndsIn(text.slice(position?.start.offset)) > lineEndsIn(value) + 1;
	return whole ? value + lineEndOf(text) : value;
}

/**
 * The diagrams of a Markdown text: its blocks of Mermaid code, in the order
 * they stand in it. For showing each while the text is still being written: a
 * diagram that is not `closed` is drawn as an `unfinished` one, until it is
 * closed or the text is written to its end.
 */
function diagramsIn(markdown: string): MarkdownDiagram[] {
	return found(markdown).map(({ block, closed }) => ({
		source: closed ? block.value : written(markdown, block),
		closed,
	}));
}

/**
 * A source as it stands in a text, every line on the margin that a list or a
 * quote around it has.
 */
function onMargin(source: string, margin: string): string {
	return source
		.split("\n")
		.map((line) => {
			const text = contentOf(line);
			return (text ? margin + text : margin.trimEnd()) + line.slice(text.length);
		})
		.join("\n");
}

/** The text with the source of one of its diagrams written anew. */
function rewritten(text: string, { value, position }: Code, source: string): string {
	const [start, end] = [position?.start.offset, position?.end.offset];
	if (start === undefined || end === undefined) {
		return text;
	}
	const margin = text
		.slice(text.lastIndexOf("\n", start - 1) + 1, start)
		.replaceAll(/[^\s>]/gu, " ");
	const block = text
		.slice(start, end)
		.replace(onMargin(value, margin), () => onMargin(source, margin));
	return text.slice(0, start) + block + text.slice(end);
}

/** The function that repairs each diagram, as the options ask for it. */
function repairingWith<Drawing>(
	options: RenderOptions<Drawing> | DrawOptions<Drawing> | RepairOptions<Drawing>,
): RepairOptions<Drawing>["repair"] {
	if ("repair" in options) {
		return options.repair;
	}
	if (options.draw) {
		const { mermaid, draw } = options;
		return (source, unfinished) => repairDiagram(source, { mermaid, draw, unfinished });
	}
	const { mermaid } = options;
	return (source, unfinished) => repairDiagram(source, { mermaid, unfinished });
}

/**
 * Repair the diagrams of a Markdown text, each as `repairDiagram` does, and
 * write them into the text as they were drawn. A diagram is a block of Mermaid
 * code: one that cannot be drawn stays as it is, and so does everything that
 * is no diagram. With `bare`, a diagram without its fence is one, too, and gets
 * the fence it lacks, if it draws. Of a text that is `unfinished`, the diagram
 * it ends in is drawn as far as it is written, and stays as it is.
 */
async function repairMarkdown<Rendered>(
	markdown: string,
	options: RenderOptions<Rendered> & MarkdownOptions,
): Promise<MarkdownRepair<Rendered>>;
async function repairMarkdown<Drawing>(
	markdown: string,
	options: (DrawOptions<Drawing> | RepairOptions<Drawing>) & MarkdownOptions,
): Promise<MarkdownRepair<Drawing>>;
async function repairMarkdown<Drawing>(
	markdown: string,
	options: (RenderOptions<Drawing> | DrawOptions<Drawing> | RepairOptions<Drawing>) &
		MarkdownOptions,
): Promise<MarkdownRepair<Drawing>> {
	const unfinished = options.unfinished === true;
	const text = options.bare === true ? withFence(markdown) : markdown;
	const repair = repairingWith(options);
	const repairs = await Promise.all(
		found(text).map(async ({ block, closed }) => {
			// Still being written: the text is, and it ends in this diagram.
			const open = unfinished && !closed;
			const diagram = await repair(open ? written(text, block) : block.value, open);
			return { block, open, diagram };
		}),
	);
	const diagrams = repairs.map(({ diagram }) => diagram);
	let repaired = text;
	// From the last one to the first, so that the places of the others hold.
	for (const { block, open, diagram } of repairs.toReversed()) {
		// What is drawn of a diagram still being written is not what stands
		// there: its last line may be left out, and its blocks are closed.
		if (diagram.ok && !open) {
			repaired = rewritten(repaired, block, diagram.source);
		}
	}
	if (text === markdown) {
		return { markdown: repaired, diagrams };
	}
	// The fence was missing: it is given only to what is a diagram for Mermaid, too.
	if (diagrams.at(0)?.ok !== true) {
		return { markdown, diagrams };
	}
	// A diagram still being written is closed by no fence yet.
	const closing = unfinished ? "" : `${repaired.endsWith("\n") ? "" : lineEndOf(markdown)}\`\`\``;
	return { markdown: repaired + closing, diagrams };
}

export { diagramsIn, repairMarkdown, withFence };
export type { MarkdownDiagram, MarkdownOptions, MarkdownRepair, RepairOptions };
