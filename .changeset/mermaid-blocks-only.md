---
"mermaid-repair": minor
---

`repairMarkdown` takes only a Mermaid code block for a diagram, unless it is told otherwise.
A diagram without its fence gets one with the new option `bare: true`: such a diagram is known by what it looks like, and notes below a word such as `timeline` could be taken for one.
`withFence` is no longer exported: `bare` does what it did.

`repairMarkdown` takes `unfinished: true` for a text that is still being written.
The diagram the text ends in, if its fence is not closed, is drawn as `repairDiagram` draws an unfinished one, and stays in the text as it is written so far.
Before, it was repaired as a finished diagram, and a half line or a block left open kept it from being drawn.

`diagramsIn` is new: the diagrams of a Markdown text as they stand in it, each with its source and whether it is closed.

A `repair` function passed to `repairMarkdown` is called with `unfinished` as its second argument, as the one of mermaid-stream is.
