// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

// Markdown texts as the tests write them, and repair functions of a caller's own.

import type { RenderResult } from "mermaid";

import { type DiagramRepair, repairDiagram } from "../../src/index.ts";
import { mermaid } from "./mermaid.ts";

/** A diagram's source as a block of Mermaid code. */
function fenced(source: string, fence = "```"): string {
	return [`${fence}mermaid`, source, fence].join("\n");
}

/** A repair function of the caller's own, as it is asked: for a source, and whether that is still being written. */
type Repair = (source: string, unfinished: boolean) => Promise<DiagramRepair<RenderResult>>;

/** A repair function of the caller's own that keeps what it has repaired. */
function keeping(): Repair {
	const kept = new Map<string, Promise<DiagramRepair<RenderResult>>>();
	return (source, unfinished) => {
		const key = JSON.stringify([source, unfinished]);
		const diagram = kept.get(key) ?? repairDiagram(source, { mermaid, unfinished });
		kept.set(key, diagram);
		return diagram;
	};
}

/** A block of Mermaid code that is not closed: the text ends in it. */
function open(source: string): string {
	return `\`\`\`mermaid\n${source}`;
}

export { fenced, keeping, open };
export type { Repair };
