// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

// The rules for the kinds of diagram that have few of them, each shown by a
// diagram as small as the rule allows.

import { describe, expect, it } from "vitest";

import { drawnAs } from "./helpers/mermaid.ts";

describe("a diagram that is mended", () => {
	it.for([
		[
			"a point of a quadrant chart gets its brackets",
			"quadrantChart\n\tTea: 0.2, 0.7",
			'quadrantChart\n\t"Tea": [0.2, 0.7]',
		],
		[
			"a field of a packet gets its quotes",
			"packet\n0-7: Flags (new)",
			'packet\n0-7: "Flags (new)"',
		],
		[
			"the text of a block goes into its box",
			'block\n\ta:2 "Tea" b:1 "Milk"',
			'block\n\ta["Tea"]:2 b["Milk"]:1',
		],
		[
			"the text of a block diagram's arrow goes between its halves",
			"block\n\ta -->|No| b",
			'block\n\ta -- "No" --> b',
		],
		[
			"an arrow in the text of a block stays",
			'block\n\ta["b -->|c| d"] -->|No| e',
			'block\n\ta["b -->|c| d"] -- "No" --> e',
		],
		[
			"a second colon in a member of a class is coded",
			"classDiagram\n\tDay : 09:30 tea",
			"classDiagram\n\tDay : 09#58;30 tea",
		],
		[
			"the round brackets of a kanban card are coded",
			"kanban\n\tTodo\n\t\tBuy tea (green)",
			"kanban\n\tTodo\n\t\tBuy tea #40;green#41;",
		],
		[
			"a state keeps its hyphen in its text",
			"stateDiagram-v2\n\ta-b --> c: d-e",
			'stateDiagram-v2\n\tstate "a-b" as a_b\n\ta_b --> c: d-e',
		],
		[
			"a bare break before an end goes",
			"sequenceDiagram\n\tloop x\n\t\tA->>B: a\n\t\tbreak\n\tend",
			"sequenceDiagram\n\tloop x\n\t\tA->>B: a\n\tend",
		],
		[
			"a bare break before an else goes",
			"sequenceDiagram\n\talt x\n\t\tA->>B: a\n\t\tbreak\n\telse\n\t\tA->>B: b\n\tend",
			"sequenceDiagram\n\talt x\n\t\tA->>B: a\n\telse\n\t\tA->>B: b\n\tend",
		],
	])("%s", async ([, source, repaired]) => {
		await expect(drawnAs(source)).resolves.toBe(repaired);
	});
});

describe("a requirement diagram", () => {
	it.for([
		[
			"a name with a letter outside ASCII",
			"requirement é {\n\tid: 1\n}",
			'requirement "é" {\n\tid: 1\n}',
		],
		["a text", "requirement a {\n\ttext: x >= 1\n}", 'requirement a {\n\ttext: "x >= 1"\n}'],
		[
			"the names in a relation",
			"element a-b {\n}\nelement é {\n}\na-b - traces -> é",
			'element "a-b" {\n}\nelement "é" {\n}\n"a-b" - traces -> "é"',
		],
	])("has %s in quotes", async ([, body, repaired]) => {
		await expect(drawnAs(`requirementDiagram\n${body}`)).resolves.toBe(
			`requirementDiagram\n${repaired}`,
		);
	});

	const TWO = "requirementDiagram\nrequirement a {\n\tid: 1\n}\nrequirement b {\n\tid: 2\n}\n";

	it("has names in a relation that was written with ids", async () => {
		await expect(drawnAs(`${TWO}1 - traces -> 2`)).resolves.toBe(`${TWO}a - traces -> b`);
	});
});

describe("a Sankey diagram", () => {
	it("has no spaces around its fields", async () => {
		await expect(drawnAs('sankey-beta\n\t"A, b", "C", 4')).resolves.toBe(
			'sankey-beta\n"A, b","C",4',
		);
	});

	it("is drawn without a total its flows add up to", async () => {
		await expect(drawnAs("sankey-beta\nA,4\nA,B,3\nA,C,1")).resolves.toBe(
			"sankey-beta\nA,B,3\nA,C,1",
		);
	});
});

describe("a treemap", () => {
	it("has its names in quotes and no word before them", async () => {
		await expect(drawnAs("treemap\n\tsection Tea\n\t\tIced tea : 3")).resolves.toBe(
			'treemap\n\t"Tea"\n\t\t"Iced tea": 3',
		);
	});

	it("has no total that its parts add up to, which Mermaid would count twice", async () => {
		await expect(drawnAs('treemap\n\t"A"\n\t\t"B": 3\n\t\t\t"C": 1\n\t\t\t"D": 2')).resolves.toBe(
			'treemap\n\t"A"\n\t\t"B"\n\t\t\t"C": 1\n\t\t\t"D": 2',
		);
	});
});

describe("a kanban board in the words of other diagrams", () => {
	it("has its sections for columns, its cards apart and its title in front matter", async () => {
		await expect(
			drawnAs("kanban\n\tboard\n\t\ttitle Tea\n\t\tsection To do\n\t\t\tBoil | Pour (hot)"),
		).resolves.toBe('---\ntitle: "Tea"\n---\nkanban\n\tTo do\n\t\tBoil\n\t\tPour #40;hot#41;');
	});
});

describe("a diagram Mermaid cannot draw", () => {
	it.for([
		["a total its flows do not add up to", "sankey-beta\nA,9\nA,B,3"],
		["a total its parts do not add up to", "treemap\n\tA: 9\n\t\tB: 1"],
		["a state whose new name is taken", "stateDiagram-v2\n\ta-b --> a_b"],
	])("is not mended for %s", async ([, source]) => {
		await expect(drawnAs(source)).resolves.toBeUndefined();
	});
});

describe("a diagram Mermaid draws as it was meant", () => {
	it.for([
		["a kanban board with a column of that name", "kanban\n\tboard\n\t\tBoil | pour"],
		["a kanban board with cards that begin as sections do", "kanban\n\tTea\n\t\tsection one"],
		[
			"a requirement whose name is the id of another",
			"requirementDiagram\nelement a {\n}\nrequirement b {\n\tid: a\n}\na - traces -> b",
		],
		[
			"two requirements with one id",
			"requirementDiagram\nrequirement a {\n\tid: 1\n}\nrequirement b {\n\tid: 1\n}\n1 - traces -> b",
		],
	])("is left alone: %s", async ([, source]) => {
		await expect(drawnAs(source)).resolves.toBe(source);
	});
});
