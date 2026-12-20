---
"mermaid-repair": patch
---

Titles and the names of sections are repaired:

- Front matter: a title that YAML refuses, such as one with quotes within its quotes, `title: "The "quiet" months"`, an apostrophe within single quotes or a colon.
- Timeline and journey: a colon in the name of a section, `section Option A: wait`. Mermaid refuses it, or draws what follows the colon as an event of the period before.
- `title: Budget` in the body of a pie chart, an XY chart, a quadrant chart, a timeline, a journey, a Gantt chart, a packet or a treemap loses its colon, which Mermaid refuses, or draws as a part of the title, a period or a task.
- A text that begins with one quoted word and ends with another, `A["Fast" or "cheap"]`, keeps the quotes of both.
