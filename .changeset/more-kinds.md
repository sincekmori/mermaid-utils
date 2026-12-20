---
"mermaid-repair": patch
---

More kinds of diagram are repaired:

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
