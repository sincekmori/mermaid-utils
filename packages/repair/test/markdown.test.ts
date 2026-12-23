// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import type { RenderResult } from "mermaid";
import { describe, expect, expectTypeOf, it, vi } from "vitest";

import { type DiagramRepair, type MarkdownRepair, repairMarkdown } from "../src/index.ts";
import { fenced, keeping, open, type Repair } from "./helpers/markdown.ts";
import { counted, mermaid } from "./helpers/mermaid.ts";
import { BEYOND_REPAIR, REPAIRED, SLIP, SOUND } from "./helpers/slips.ts";

/** A repair function of the caller's own that knows one slip, and writes what it likes for it. */
function swapping(source: string): DiagramRepair<undefined> {
	return source === SLIP
		? { ok: true, source: "flowchart TD\n\tA --> B", changed: true, drawing: undefined }
		: { ok: false, source, changed: false, error: undefined };
}

describe("repairing the diagrams of a Markdown text", () => {
	it("hands back a text without a diagram as it is, and asks for no repair", async () => {
		const text =
			"# Plan\n\nNo diagram here, only the word mermaid.\n\n```js\nlet a = [b (c)];\n```\n";
		const repair = vi.fn<(source: string) => DiagramRepair<string>>();

		await expect(repairMarkdown(text, { repair })).resolves.toStrictEqual({
			markdown: text,
			diagrams: [],
		});
		expect(repair).not.toHaveBeenCalled();
	});

	it("writes a repaired diagram where it stood and changes nothing else", async () => {
		const text = `Here is the flow.\n\n${fenced(SLIP)}\n\nIt has two steps.\n`;
		const { draw, asked } = counted();
		const { markdown, diagrams } = await repairMarkdown(text, { mermaid, draw });

		expect(markdown).toBe(`Here is the flow.\n\n${fenced(REPAIRED)}\n\nIt has two steps.\n`);
		expect(diagrams).toStrictEqual([
			{
				ok: true,
				source: REPAIRED,
				changed: true,
				drawing: expect.stringContaining("<svg") as string,
			},
		]);
		expect(asked).toStrictEqual([SLIP, REPAIRED]);
	});

	it("hands back a text whose diagrams are sound as it is, each drawn once", async () => {
		const text = `${fenced(SOUND)}\n\nAnd again:\n\n${fenced(SOUND, "~~~")}\n`;
		const { draw, asked } = counted();
		const { markdown, diagrams } = await repairMarkdown(text, { mermaid, draw });

		expect(markdown).toBe(text);
		expect(diagrams).toMatchObject([
			{ ok: true, changed: false },
			{ ok: true, changed: false },
		]);
		expect(asked).toStrictEqual([SOUND, SOUND]);
	});

	it("repairs each diagram by itself and leaves one beyond repair as it is", async () => {
		const text = [fenced(SOUND), "Then:", fenced(BEYOND_REPAIR), "At last:", fenced(SLIP)].join(
			"\n\n",
		);
		const { markdown, diagrams } = await repairMarkdown(text, { mermaid });

		expectTypeOf(diagrams).toEqualTypeOf<DiagramRepair<RenderResult>[]>();

		expect(markdown).toBe(
			[fenced(SOUND), "Then:", fenced(BEYOND_REPAIR), "At last:", fenced(REPAIRED)].join("\n\n"),
		);
		expect(diagrams).toMatchObject([
			{ ok: true, source: SOUND, changed: false },
			{ ok: false, source: BEYOND_REPAIR, error: { code: "SYNTAX" } },
			{ ok: true, source: REPAIRED, changed: true },
		]);
	});

	it.for(["\n", "\r\n"])(
		"keeps a diagram on the margin of the list or the quote it stands in, with the line ends %j",
		async (lineEnd) => {
			const text = [
				"1. First, the order:",
				"",
				"   ```mermaid",
				"   flowchart TD",
				"   \tA[Receive order (web)] --> B[Pack]",
				"",
				"   \tB --> C[Ship (by noon)]",
				"   ```",
				"",
				"> Then the day:",
				">",
				"> ```mermaid",
				"> timeline",
				"> \t09:30 : Kickoff",
				"> ```",
			].join(lineEnd);
			const { markdown } = await repairMarkdown(text, { mermaid });

			expect(markdown).toBe(
				[
					"1. First, the order:",
					"",
					"   ```mermaid",
					"   flowchart TD",
					'   \tA["Receive order (web)"] --> B["Pack"]',
					"",
					'   \tB --> C["Ship (by noon)"]',
					"   ```",
					"",
					"> Then the day:",
					">",
					"> ```mermaid",
					"> timeline",
					"> \t09#58;30 : Kickoff",
					"> ```",
				].join(lineEnd),
			);
		},
	);

	it("leaves code alone that is no Mermaid diagram, whatever it looks like", async () => {
		const text = [
			"```text",
			SLIP,
			"```",
			"",
			"````markdown",
			fenced(SLIP),
			"````",
			"",
			`    ${fenced(SLIP).replaceAll("\n", "\n    ")}`,
		].join("\n");

		await expect(repairMarkdown(text, { mermaid })).resolves.toStrictEqual({
			markdown: text,
			diagrams: [],
		});
	});

	it("repairs a diagram and not the same text that stands above it as other code", async () => {
		const text = ["```text", SLIP, "```", "", fenced(SLIP), "", fenced(SLIP)].join("\n");
		const { markdown } = await repairMarkdown(text, { mermaid });

		expect(markdown).toBe(
			["```text", SLIP, "```", "", fenced(REPAIRED), "", fenced(REPAIRED)].join("\n"),
		);
	});

	it("repairs the diagram a text ends in, whose fence is not closed", async () => {
		const { markdown } = await repairMarkdown(`The flow:\n\n${open(SLIP)}\n`, { mermaid });

		expect(markdown).toBe(`The flow:\n\n${open(REPAIRED)}\n`);
	});

	it("repairs with the caller's own function, which is asked once for each diagram", async () => {
		const repair = vi.fn<Repair>(keeping());
		const text = `${fenced(SLIP)}\n\n${fenced(SOUND)}\n`;
		const first = await repairMarkdown(text, { repair });
		const second = await repairMarkdown(text, { repair });

		expectTypeOf(first).toEqualTypeOf<MarkdownRepair<RenderResult>>();

		expect(first.markdown).toBe(`${fenced(REPAIRED)}\n\n${fenced(SOUND)}\n`);
		expect(repair.mock.calls).toStrictEqual([
			[SLIP, false],
			[SOUND, false],
			[SLIP, false],
			[SOUND, false],
		]);
		// What the function kept is what is handed back: nothing was drawn again.
		expect(second.diagrams[0]).toBe(first.diagrams[0]);
	});

	it("writes what the caller's own function hands back", async () => {
		const { markdown } = await repairMarkdown(`${fenced(SLIP)}\n\n${fenced(SOUND)}`, {
			repair: swapping,
		});

		expect(markdown).toBe(`${fenced("flowchart TD\n\tA --> B")}\n\n${fenced(SOUND)}`);
	});
});
