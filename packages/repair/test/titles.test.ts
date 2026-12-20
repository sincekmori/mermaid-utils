// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

// The titles of diagrams and the names of their sections, each rule shown by a
// diagram as small as the rule allows.

import { describe, expect, it } from "vitest";

import { repairDiagram } from "../src/index.ts";
import { counted, drawnAs, mermaid } from "./helpers/mermaid.ts";

const FLOWCHART = "flowchart TD\n\tA --> B";

describe("a title in front matter", () => {
	it.for([
		["quotes within its quotes", '"Tea "to go" today"', String.raw`"Tea \"to go\" today"`],
		["quotes around a word with a mark", '"Say "no!" today"', String.raw`"Say \"no!\" today"`],
		["the quotes of inches and of an acronym", '"Up 5" in ארה"ב"', String.raw`"Up 5\" in ארה\"ב"`],
		["the quotes of acronyms", '"סה"כ 17 ש"ח"', String.raw`"סה\"כ 17 ש\"ח"`],
		[
			"a quote with a backslash and one without",
			String.raw`"A \"b\" "c""`,
			String.raw`"A \"b\" \"c\""`,
		],
		["an apostrophe within single quotes", "'It's tea'", `"It's tea"`],
		["quotes around its first word", '"Tea" to go', String.raw`"\"Tea\" to go"`],
		[
			"quotes around its first word and its last",
			'"Tea" or "milk"',
			String.raw`"\"Tea\" or \"milk\""`,
		],
		["single quotes around words", "'Tea' or 'milk'", `"'Tea' or 'milk'"`],
		["a colon", "Tea: how", '"Tea: how"'],
		["a bracket", "[Draft] Tea", '"[Draft] Tea"'],
		["a backslash", String.raw`"C:\tea\%"`, String.raw`"C:\\tea\\%"`],
	])("is written as YAML has it, with %s", async ([, title, repaired]) => {
		await expect(drawnAs(`---\ntitle: ${title}\n---\n${FLOWCHART}`)).resolves.toBe(
			`---\ntitle: ${repaired}\n---\n${FLOWCHART}`,
		);
	});

	it("keeps its margin, its line end and what stands around it", async () => {
		const above = "---\r\nconfig:\r\n  title: x\r\n";
		const below = "  \r\n---\r\nflowchart TD\r\n\tA";

		await expect(drawnAs(`${above}title: a: b${below}`)).resolves.toBe(
			`${above}title: "a: b"${below}`,
		);
	});

	it("is written so above a kind that is named another way", async () => {
		await expect(drawnAs("---\ntitle: a: b\n---\nMindmap\n\tTea")).resolves.toBe(
			'---\ntitle: "a: b"\n---\nmindmap\n\tTea',
		);
	});

	it("is shown with its quotes", async () => {
		const repair = await repairDiagram(`---\ntitle: "a "b" c"\n---\n${FLOWCHART}`, {
			mermaid,
			draw: counted().draw,
		});

		expect(repair).toHaveProperty("ok", true);
		expect(JSON.stringify(repair)).toContain("a &quot;b&quot; c");
	});

	it("gives the error of the source as it was given where more is wrong", async () => {
		const repair = await repairDiagram(`---\ntitle: a: b\nconfig: c: d\n---\n${FLOWCHART}`, {
			mermaid,
		});

		expect(repair).toHaveProperty("ok", false);
		expect(repair).toHaveProperty("error.message", expect.stringContaining("title: a: b"));
	});
});

const CHARTS: Record<string, string> = {
	pie: '"Tea": 1',
	quadrantChart: "Tea: [0.2, 0.7]",
	timeline: "2026 : Tea",
	journey: "Tea: 5: Ann",
	gantt: "Tea :2026-01-04, 1d",
	packet: '0-7: "Tea"',
	treemap: '"Tea": 1',
};

describe("a title with a colon behind the word", () => {
	it.for(Object.entries(CHARTS))("loses it, and its quotes, in a %s", async ([kind, line]) => {
		const repaired = `${kind}\n\ttitle Tea: how\n\t${line}`;

		await expect(drawnAs(`${kind}\n\ttitle: Tea: how\n\t${line}`)).resolves.toBe(repaired);
		await expect(drawnAs(`${kind}\n\ttitle: "Tea: how"\n\t${line}`)).resolves.toBe(repaired);
		await expect(drawnAs(`${kind}\n\ttitle : Tea: how\n\t${line}`)).resolves.toBe(repaired);
	});

	it.for([
		['title: "Tea (2026)"', 'title "Tea (2026)"'],
		["title: Tea (2026)", 'title "Tea (2026)"'],
	])("loses it and has quotes in an XY chart: %s", async ([title, repaired]) => {
		await expect(drawnAs(`xychart-beta\n\t${title}\n\tbar [1]`)).resolves.toBe(
			`xychart-beta\n\t${repaired}\n\tbar [1]`,
		);
	});

	it.for([
		['pie title: Tea\n\t"a": 1', 'pie title Tea\n\t"a": 1'],
		['pie title : Tea\n\t"a": 1', 'pie title Tea\n\t"a": 1'],
		['pie showData title: Tea\n\t"a": 1', 'pie showData title Tea\n\t"a": 1'],
		["xychart-beta title: Tea\n\tbar [1]", 'xychart-beta title "Tea"\n\tbar [1]'],
		[
			"xychart-beta horizontal title: Tea\n\tbar [1]",
			'xychart-beta horizontal title "Tea"\n\tbar [1]',
		],
	])("loses it in the first line: %s", async ([source, repaired]) => {
		await expect(drawnAs(source)).resolves.toBe(repaired);
	});

	it.for([
		["front matter", '---\ntitle: Tea\n---\npie\n\t"a": 1'],
		["a task of a journey", "journey\n\ttitle: 3: Ann"],
		["a task of a Gantt chart", "gantt\n\ttitle: 2026-01-04, 1d"],
		["a leaf of a treemap", 'treemap\n\t"title": 3'],
		["a title that has a colon of its own", 'pie title My title: tea\n\t"a": 1'],
	])("is none in %s", async ([, source]) => {
		await expect(drawnAs(source)).resolves.toBe(source);
	});
});

describe("the name of a section", () => {
	const LINES: Record<string, string> = { timeline: "Today : Tea", journey: "Tea: 5: Ann" };

	it.for(
		Object.keys(LINES).flatMap((kind) =>
			[
				["A: b", "A#58; b"],
				["A : b", "A #58; b"],
				['"A: b"', '"A#58; b"'],
				["A:", "A#58;"],
				["10:00", "10#58;00"],
				["A: b : c", "A#58; b #58; c"],
			].map(([name = "", repaired = ""]) => [kind, name, repaired] as const),
		),
	)("in a %s has the colons of %s coded", async ([kind, name, repaired]) => {
		const source = (section: string): string =>
			`${kind}\n\tsection One\n\t\t${LINES[kind]}\n\tsection ${section}\n\t\t${LINES[kind]}`;

		await expect(drawnAs(source(name))).resolves.toBe(source(repaired));
	});

	it.for([
		["without a colon", "timeline\n\tsection A\n\t\tb : c"],
		["with a coded one", "timeline\n\tsection A#58; b\n\t\tc : d"],
		["in a Gantt chart", "gantt\n\tsection A: b\n\tc :2026-01-04, 1d"],
	])("is left alone %s", async ([, source]) => {
		await expect(drawnAs(source)).resolves.toBe(source);
	});

	it("is coded while the diagram is being written", async () => {
		await expect(
			repairDiagram("timeline\n\tsection A: b\n\t\tc : d\n\tsec", { mermaid, unfinished: true }),
		).resolves.toMatchObject({ ok: true, source: "timeline\n\tsection A#58; b\n\t\tc : d\n" });
	});
});
