# mermaid-repair

## 0.3.0

### Minor Changes

- ce9f08d: `repairMarkdown` takes only a Mermaid code block for a diagram, unless it is told otherwise.
  A diagram without its fence gets one with the new option `bare: true`: such a diagram is known by what it looks like, and notes below a word such as `timeline` could be taken for one.
  `withFence` is no longer exported: `bare` does what it did.

  `repairMarkdown` takes `unfinished: true` for a text that is still being written.
  The diagram the text ends in, if its fence is not closed, is drawn as `repairDiagram` draws an unfinished one, and stays in the text as it is written so far.
  Before, it was repaired as a finished diagram, and a half line or a block left open kept it from being drawn.

  `diagramsIn` is new: the diagrams of a Markdown text as they stand in it, each with its source and whether it is closed.

  A `repair` function passed to `repairMarkdown` is called with `unfinished` as its second argument, as the one of mermaid-stream is.

## 0.2.8

### Patch Changes

- 3cc02c5: The README points to [mermaid-stream](https://github.com/sincekmori/mermaid-utils/tree/main/packages/stream) for a diagram that is shown while the model is still writing it.

## 0.2.7

### Patch Changes

- f709e01: Titles and the names of sections are repaired:

  - Front matter: a title that YAML refuses, such as one with quotes within its quotes, `title: "The "quiet" months"`, an apostrophe within single quotes or a colon.
  - Timeline and journey: a colon in the name of a section, `section Option A: wait`. Mermaid refuses it, or draws what follows the colon as an event of the period before.
  - `title: Budget` in the body of a pie chart, an XY chart, a quadrant chart, a timeline, a journey, a Gantt chart, a packet or a treemap loses its colon, which Mermaid refuses, or draws as a part of the title, a period or a task.
  - A text that begins with one quoted word and ends with another, `A["Fast" or "cheap"]`, keeps the quotes of both.

## 0.2.6

### Patch Changes

- 2bc0587: More kinds of diagram are repaired:

  - Quadrant chart: a point without its brackets, `"Tea": 0.2, 0.7`.
  - Requirement diagram: names and texts that lack their quotes, and relations that name requirements by their ids, which Mermaid leaves out without a word.
  - Packet: labels that lack their quotes.
  - Block diagram: a text behind the width of its block, and one between bars on an arrow, which Mermaid draws as a box.
  - Treemap: names that lack their quotes, the word `section`, and a total that its parts add up to, which Mermaid counts twice.
  - Sankey diagram: spaces around fields, and a row with nothing but the total of a node.
  - Kanban board: `board`, `title`, `section` and `|`, which Mermaid draws as cards, and round brackets in a card, of which Mermaid leaves only what is inside.
  - Sequence diagram: a bare `break` before the `end` or the `else` of a block.
  - State diagram: hyphens in the names of states.
  - Class diagram: a second colon in a member.

## 0.2.5

### Patch Changes

- c189c4e: The name of a diagram's kind is written as Mermaid writes it where only hyphens and capitals differ, such as `quadrant-chart` or `Mindmap`.
  An XY chart has its direction apart from its name: `xychart-horizontal` becomes `xychart horizontal`.
  A flowchart with a `title:` line in its body gets that title in its front matter, if there is none yet.

## 0.2.4

### Patch Changes

- 6e877e6: A quadrant chart with a quadrant that has no label, such as `quadrant-4` or `quadrant-3 -`, is drawn: the line, which Mermaid refuses, is left out.

## 0.2.3

### Patch Changes

- 50a28fc: A diagram without its fence now gets one also below other text, such as a sentence that introduces it, if it stands below an empty line and ends the text.
  Text between two `---` lines is taken for front matter only if it is Mermaid's: in 0.2.2, prose between two rules above a diagram without its fence was taken into the diagram, and was lost.
  A first line such as `flowchart TD` gets its fence once a line below it has begun, and not while it stands alone.

## 0.2.2

### Patch Changes

- 8db1b7d: A text that is nothing but a diagram's source now gets its fence also when front matter, directives such as `%%{init: …}%%`, comments or empty lines stand above the diagram's first line.

## 0.2.1

### Patch Changes

- 994b5f7: The README says to drop the last line of a diagram that a Markdown renderer ends with a line end of its own, such as react-markdown.
  The package now lives in the mermaid-utils repository, next to mermaid-stream.

## 0.2.0

### Minor Changes

- 89f380e: `repairDiagram` takes `unfinished: true` for a diagram that is still being written, such as one in a reply that is still arriving.
  Only its whole lines are drawn, the blocks it is still in are closed, and a block opened in its last line is left out.
  A finished diagram that lacks its `end` is now drawn once instead of twice, and comes back as before.

## 0.1.1

### Patch Changes

- dddd832: The README shows what is repaired as a diff for each kind of diagram.

## 0.1.0

### Minor Changes

- First release: repairs the syntax slips LLMs make in Mermaid diagrams, without calling the model again.
  `repairDiagram` draws a diagram's source with the caller's own Mermaid, mends the lines Mermaid complains of or would misread until the diagram is drawn, and hands back the repaired source together with the drawing that showed it sound, so nothing is drawn twice.
  `repairMarkdown` does the same for every Mermaid code block of a Markdown text, such as a model's reply, and changes nothing else of it; `withFence` gives a text that is nothing but a diagram's source the fence it lacks.
  Flowcharts, sequence diagrams, timelines, XY charts, quadrant charts, mindmaps and Gantt charts are repaired, with the latest major version of Mermaid (13), in Node and in browsers.
