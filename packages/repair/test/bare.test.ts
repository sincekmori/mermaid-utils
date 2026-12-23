// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

// A diagram without its fence: taken for one only where that is asked for.

import { describe, expect, it, vi } from "vitest";

import { repairMarkdown } from "../src/index.ts";
import { withFence } from "../src/markdown.ts";
import { fenced, open, type Repair } from "./helpers/markdown.ts";
import { mermaid } from "./helpers/mermaid.ts";
import { BEYOND_REPAIR, crlf, REPAIRED, SLIP, SOUND } from "./helpers/slips.ts";

describe("the fence a diagram may lack", () => {
	it("is given to a text that is a diagram's source and nothing else", () => {
		expect(withFence(SLIP)).toBe(open(SLIP));
	});

	it("is given to a source that is still being written", () => {
		const source = "sequenceDiagram\n\tAnn->>Ben: Hel";

		expect(withFence(source)).toBe(open(source));
	});

	it.for([
		"graph TD",
		"flowchart TB",
		"flowchart TD",
		"flowchart BT",
		"flowchart RL",
		"flowchart LR",
		"sequenceDiagram",
		"classDiagram",
		"stateDiagram",
		"stateDiagram-v2",
		"erDiagram",
		"quadrantChart",
		"gantt",
		"mindmap",
		"timeline",
		"journey",
		"gitGraph",
		"gitGraph:",
		"pie",
		"pie showData",
		"pie title Pets",
		"pie title: Pets",
		"xychart",
		"xychart-beta",
		"xychart-beta horizontal",
	])("is given to a diagram whose first line is %s", (first) => {
		expect(withFence(`${first}\n\tA`)).toBe(open(`${first}\n\tA`));
	});

	it.for([
		["front matter", "---\nconfig:\n  theme: forest\n---\nflowchart TD\n\tA"],
		["a directive", "%%{init: {'theme': 'forest'}}%%\nflowchart TD\n\tA"],
		[
			"front matter, a comment and an empty line",
			"---\ntitle: Steps\n---\n%% steps\n\nflowchart TD\n\tA",
		],
	])("is given to a diagram with %s above its first line", ([, source]) => {
		expect(withFence(source)).toBe(open(source));
	});

	it.for([
		["prose", "The plan has two steps.\n\n", "flowchart TD\n\tA"],
		["prose and a directive", "The plan.\n\n", "%%{init: {}}%%\nflowchart TD\n\tA"],
		["prose and front matter", "The plan.\n\n", "---\ntitle: Steps\n---\nflowchart TD\n\tA"],
		["prose between two rules", "---\n\nThe plan.\n\n---\n\n", "flowchart TD\n\tA"],
	])("is given to a diagram below %s, and to nothing above it", ([, above, source]) => {
		expect(withFence(`${above}${source}`)).toBe(`${above}${open(source)}`);
	});

	it.for([
		["front matter that is not closed yet", "---\nconfig:\n  theme: forest\n"],
		["front matter whose diagram has not begun yet", "---\nconfig:\n  theme: forest\n---\n"],
		["front matter above prose", "---\ntitle: Plan\n---\nThe plan has two steps.\n"],
		["a diagram right below a line of prose", "The plan:\nflowchart TD\n\tA"],
		["prose", "A flowchart shows the steps.\nIt has two of them."],
		["prose below a line that could begin a diagram", "flowchart TD\nis how a flowchart begins."],
		["a first line alone", "flowchart TD\n"],
		["a text with a fence", fenced(SLIP)],
		["a diagram with a fence below it", "flowchart TD\n\tA --> B\n\t```"],
		["a diagram in a fence of tildes", "~~~\n\nflowchart TD\n\tA"],
		["a text with a diagram and more", `${SLIP}\n\nThat is the flow.`],
	])("is not given to %s", ([, text]) => {
		expect(withFence(text)).toBe(text);
	});
});

describe("repairing a diagram without its fence", () => {
	it("takes a diagram without its fence for no diagram, unless it is asked to", async () => {
		const text = `The plan (short):\n\n${SLIP}`;
		const repair = vi.fn<Repair>();

		await expect(repairMarkdown(text, { repair })).resolves.toStrictEqual({
			markdown: text,
			diagrams: [],
		});
		expect(repair).not.toHaveBeenCalled();
	});

	it("gives a text that is nothing but a diagram's source its fence", async () => {
		const { markdown, diagrams } = await repairMarkdown(SLIP, { mermaid, bare: true });

		expect(markdown).toBe(fenced(REPAIRED));
		expect(diagrams).toMatchObject([{ ok: true, source: REPAIRED, changed: true }]);
		await expect(repairMarkdown(`${SOUND}\n`, { mermaid, bare: true })).resolves.toMatchObject({
			markdown: fenced(SOUND),
		});
	});

	it("gives a diagram below prose its fence and leaves the prose as it is", async () => {
		const { markdown } = await repairMarkdown(`The plan (short):\n\n${SLIP}`, {
			mermaid,
			bare: true,
		});

		expect(markdown).toBe(`The plan (short):\n\n${fenced(REPAIRED)}`);
	});

	it("gives a diagram's source with the line ends of Windows a fence with them too", async () => {
		const { markdown } = await repairMarkdown(crlf(SLIP), { mermaid, bare: true });

		expect(markdown).toBe(crlf(fenced(REPAIRED)));
	});

	it("gives no fence to a text Mermaid cannot draw", async () => {
		const { markdown, diagrams } = await repairMarkdown(BEYOND_REPAIR, { mermaid, bare: true });

		expect(markdown).toBe(BEYOND_REPAIR);
		expect(diagrams).toMatchObject([{ ok: false, source: BEYOND_REPAIR }]);
	});
});
