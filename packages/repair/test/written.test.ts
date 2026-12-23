// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

// A Markdown text that is still being written: its diagrams as far as they are written.

import { describe, expect, expectTypeOf, it, vi } from "vitest";

import { diagramsIn, type MarkdownDiagram, repairMarkdown } from "../src/index.ts";
import { fenced, keeping, open, type Repair } from "./helpers/markdown.ts";
import { mermaid } from "./helpers/mermaid.ts";
import { REPAIRED, SLIP, SOUND } from "./helpers/slips.ts";

describe("repairing a Markdown text that is still being written", () => {
	it("draws the diagram the text ends in as far as it is written, and leaves it as it stands", async () => {
		const text = `The flow:\n\n${open(SLIP)}\n\tsubgraph Depot\n\t\tB --> C[Shi`;
		const { markdown, diagrams } = await repairMarkdown(text, { mermaid, unfinished: true });

		expect(markdown).toBe(text);
		// The half line is left out, and the subgraph, which has nothing in it yet.
		expect(diagrams).toMatchObject([{ ok: true, source: `${REPAIRED}\n`, changed: true }]);
	});

	it("takes half a closing fence for no line of the diagram", async () => {
		const text = `${open(SOUND)}\n\`\``;
		const { markdown, diagrams } = await repairMarkdown(text, { mermaid, unfinished: true });

		expect(markdown).toBe(text);
		expect(diagrams).toMatchObject([{ ok: true, source: `${SOUND}\n` }]);
	});

	it("repairs the diagrams that are closed as it does those of a finished text", async () => {
		const repair = vi.fn<Repair>(keeping());
		const half = `${SOUND}\n\tB --> C[Shi`;
		const { markdown } = await repairMarkdown(`${fenced(SLIP)}\n\nThen:\n\n${open(half)}`, {
			repair,
			unfinished: true,
		});

		expect(markdown).toBe(`${fenced(REPAIRED)}\n\nThen:\n\n${open(half)}`);
		expect(repair.mock.calls).toStrictEqual([
			[SLIP, false],
			[half, true],
		]);
	});

	it("takes a diagram that is closed for a finished one, though the text ends in it", async () => {
		const repair = vi.fn<Repair>(keeping());
		const { markdown } = await repairMarkdown(fenced(SLIP), { repair, unfinished: true });

		expect(markdown).toBe(fenced(REPAIRED));
		expect(repair.mock.calls).toStrictEqual([[SLIP, false]]);
	});

	it("gives a diagram without its fence the fence that opens it, and none that closes it", async () => {
		const text = `${SLIP}\n\tB --> C[Shi`;
		const { markdown, diagrams } = await repairMarkdown(text, {
			mermaid,
			bare: true,
			unfinished: true,
		});

		expect(markdown).toBe(open(text));
		expect(diagrams).toMatchObject([{ ok: true, source: `${REPAIRED}\n` }]);
	});
});

describe("the diagrams of a Markdown text", () => {
	it("are its blocks of Mermaid code, in the order they stand in it", () => {
		const text = ["```text", SLIP, "```", fenced(SLIP), "Then:", fenced(SOUND, "~~~")].join("\n\n");
		const diagrams = diagramsIn(text);

		expectTypeOf(diagrams).toEqualTypeOf<MarkdownDiagram[]>();

		expect(diagrams).toStrictEqual([
			{ source: SLIP, closed: true },
			{ source: SOUND, closed: true },
		]);
	});

	it("are none in a text without a block of Mermaid code", () => {
		expect(diagramsIn(`The plan (short):\n\n${SLIP}`)).toStrictEqual([]);
	});

	it.for([
		["a fence that opens it alone", "```mermaid", ""],
		["a first line", "```mermaid\nflowchart TD\n", "flowchart TD\n"],
		["half a line", "```mermaid\nflowchart TD\n\tA --> B", "flowchart TD\n\tA --> B"],
		["half a closing fence", "```mermaid\nflowchart TD\n``", "flowchart TD\n``"],
		[
			"a fence too far in to close it",
			"```mermaid\nflowchart TD\n    ```\n",
			"flowchart TD\n    ```\n",
		],
		["empty lines", "```mermaid\nflowchart TD\n\n\n", "flowchart TD\n\n\n"],
		["a line in a list", "- ```mermaid\n  flowchart TD\n", "flowchart TD\n"],
		["a line in a list and half a margin", "- ```mermaid\n  flowchart TD\n ", "flowchart TD\n"],
		["a line in a quote", "> ```mermaid\n> flowchart TD\n>", "flowchart TD\n"],
		["the line ends of Windows", "```mermaid\r\nflowchart TD\r\n", "flowchart TD\r\n"],
	])("has the one a text ends in as far as it is written: %s", ([, text, source]) => {
		expect(diagramsIn(text)).toStrictEqual([{ source, closed: false }]);
	});

	it.for([
		["its fence is closed", fenced(SOUND), SOUND],
		["its fence is closed above a line end", `${fenced(SOUND)}\n`, SOUND],
		[
			"the quote it is in ends above more text",
			"> ```mermaid\n> flowchart TD\n\nThat is it.",
			"flowchart TD",
		],
	])("has a diagram as closed where %s", ([, text, source]) => {
		expect(diagramsIn(text)).toStrictEqual([{ source, closed: true }]);
	});

	it("has only the last one of a text as not closed", () => {
		expect(diagramsIn(`${fenced(SLIP)}\n\n${open(SOUND)}\n`)).toStrictEqual([
			{ source: SLIP, closed: true },
			{ source: `${SOUND}\n`, closed: false },
		]);
	});
});
