# mermaid-repair

Repairs the syntax slips LLMs make in [Mermaid](https://mermaid.js.org) diagrams, without calling the model again.

```
a model's diagram ──▶ mermaid-repair ──your Mermaid──▶ a source that draws, and its drawing
```

You hand it a diagram's source, or a whole Markdown reply, together with the Mermaid your app already loads.
It hands back the source as Mermaid draws it, and the drawing that showed so.

If your app shows a diagram in the browser while the model is still writing it, as a chat does, start with [mermaid-stream](https://github.com/sincekmori/mermaid-utils/tree/main/packages/stream).
It repairs the diagram with mermaid-repair, and shows it growing as it is written, without flicker.

## Why

A model that writes Mermaid gets the diagram right and its punctuation wrong.
It writes `A[Receive order (web)]`, and Mermaid refuses the whole flowchart for the bracket in the text.
It writes `09:30 : Kickoff` in a timeline, and the colon of the time is one colon too many.
Asking the model again costs a round trip, and may bring the same slip back.

Nearly all of these slips are one slip: a text holds a character that means something to Mermaid, and stands there without the quotes or the character code it needs.
That is repaired without a model.

- **No model call.** A repair is a few string operations around the drawing you were going to make anyway.
- **Mermaid is the judge.** A source counts as repaired only once Mermaid has drawn it, so what comes back as drawn was drawn.
- **Nothing is drawn twice.** The drawing that showed a source is sound comes back with it, yours to show. A sound diagram is drawn once, and one with a slip usually twice.
- **Only how texts are written is repaired.** Boxes and arrows are not guessed at. A diagram Mermaid reads as it was meant comes back as it was given, and so does everything in a reply that is no diagram.
- **Your Mermaid.** Mermaid is not bundled: you pass in the one you have. The same code runs in Node and in browsers.

## Install

```sh
npm install mermaid-repair
```

Mermaid is yours to bring: installed from npm, or loaded from a CDN.
Only the latest major version of Mermaid is supported, which is 13 today, and `peerDependencies` names it.
A release that moves to a new major version of Mermaid drops the one before.

It runs in Node.js 24 or later.
In a browser it needs ES2023 and lookbehind in regular expressions, which Chrome and Edge 110, Firefox 115 and Safari 16.4 (on iOS too) or later have.
Mermaid has requirements of its own as well.
The package ships ES modules with types, which Node.js loads with `require` as well as with `import`.

## Usage

### A diagram

```ts
import mermaid from "mermaid";
import { repairDiagram } from "mermaid-repair";

const repair = await repairDiagram("flowchart TD\n\tA[Receive order (web)] --> B[Pack]", {
  mermaid,
});

if (repair.ok) {
  repair.source; // 'flowchart TD\n\tA["Receive order (web)"] --> B["Pack"]'
  repair.changed; // true
  element.innerHTML = repair.drawing.svg; // what mermaid.render() returned for that source
} else {
  repair.error; // what Mermaid threw for the source as it was given
}
```

`mermaid` is the default export of Mermaid, or an instance from `createMermaid()`.

|           | `ok: true`                                   | `ok: false`                             |
| :-------- | :------------------------------------------- | :-------------------------------------- |
| `source`  | The source that was drawn.                   | The source as it was given.             |
| `changed` | Whether `source` differs from the one given. | `false`.                                |
| `drawing` | What drawing `source` returned.              |                                         |
| `error`   |                                              | What drawing the source as given threw. |

A text that is no diagram at all comes back with `ok: false` and Mermaid's error for it, and nothing is drawn.
The promise does not reject for a diagram that cannot be drawn.

### Your own drawing

Without `draw`, a source is drawn with `mermaid.render(id, source)`.
The id is made from the source, so the same source gives the same drawing.

Pass `draw` to draw another way: under an id of your own, in a worker, with a timeout, as more than one picture.
It takes a source and returns what you want back as `drawing`.
For a source that cannot be drawn it throws what Mermaid throws, whose `diagnostics` say which lines to mend.

```ts
const repair = await repairDiagram(source, {
  mermaid,
  draw: async (text) => {
    const { svg } = await mermaid.render(`diagram-${crypto.randomUUID()}`, text);
    return svg;
  },
});

if (repair.ok) {
  element.innerHTML = repair.drawing; // the string `draw` returned
}
```

`draw` is called once for each text that is tried: once or twice as a rule, and eight times at most.
With `draw`, all that is used of `mermaid` is `detectType`.

### The diagrams of a Markdown text

```ts
import mermaid from "mermaid";
import { repairMarkdown } from "mermaid-repair";

const { markdown, diagrams } = await repairMarkdown(reply, { mermaid });
```

`markdown` is the text with every Mermaid code block written as it was drawn.
Nothing else of it changes: not its prose, not its other code, not the margin of a list or a quote that a diagram stands in.
A diagram that cannot be drawn stays as it is.

`diagrams` holds what became of each diagram, as `repairDiagram` hands it back, in the order they stand in the text.
To show the text, show `diagrams[i].drawing` for its Mermaid block number `i`: there is nothing to draw again.

A diagram is a Mermaid code block, and nothing else is: a text without one comes back as it is.

`repairMarkdown` takes `mermaid` and `draw` as `repairDiagram` does.

### A diagram without its fence

Models leave the fence out at times.
With `bare: true`, a diagram without one is a diagram too, and gets its fence, if Mermaid draws it.

```ts
const { markdown, diagrams } = await repairMarkdown(reply, { mermaid, bare: true });
```

It is taken for one where the text ends in it and has no other fence.
Above it the text may say something else, down to an empty line; below it there is nothing more.
Front matter, directives such as `%%{init: …}%%`, comments and empty lines may stand above the diagram's first line, and the lines below that one are indented.

Such a diagram is known by what it looks like, and a text that is none can look like one.
Mermaid draws nearly any indented lines below the word `timeline` or `mindmap`, so notes that stand below one of those words get a fence as well.
Leave `bare` out where no text may be taken for a diagram by mistake.

### Keeping what was drawn

A text is often repaired more than once: while it is still being written, or each time it is shown.
Pass `repair` to decide how each diagram is repaired, and keep what you have.

```ts
import mermaid, { type RenderResult } from "mermaid";
import { type DiagramRepair, repairDiagram, repairMarkdown } from "mermaid-repair";

const kept = new Map<string, Promise<DiagramRepair<RenderResult>>>();

function repair(source: string, unfinished: boolean): Promise<DiagramRepair<RenderResult>> {
  if (unfinished) {
    return repairDiagram(source, { mermaid, unfinished });
  }
  const diagram = kept.get(source) ?? repairDiagram(source, { mermaid });
  kept.set(source, diagram);
  return diagram;
}

const { markdown, diagrams } = await repairMarkdown(reply, { repair });
```

`unfinished` says whether the diagram is still being written, as below: it is `false` for every diagram of a finished text.
A diagram that is still being written is another text nearly every time, so nothing of it is kept.
`streamDiagram` of mermaid-stream takes a `repair` of the same kind, so one function can keep the drawings of both.

`repair` is also the place to load Mermaid only once a text has a diagram: it is not called for a text without one.

### A text that is still being written

To show a diagram growing in the browser as the model writes it, use [mermaid-stream](https://github.com/sincekmori/mermaid-utils/tree/main/packages/stream).
It draws with the `unfinished` option below, decides when to draw, and moves each drawing into the next.

A diagram that is still being written is drawn as far as it goes with `unfinished: true`.

```ts
const repair = await repairDiagram(source, { mermaid, unfinished: true });
```

- Only whole lines are drawn: a last line without its line end may be half a line, and is left out.
- The blocks the text is still in are closed, the one opened last first: a subgraph, a `loop` or an `alt`, the body of a class, a namespace, a composite state.
  A block whose line ends with `{` is closed with `}`, any other with `end`, and the closers end as the lines of the text do.
  Mermaid's error says which blocks are open, so a diagram with an open block takes one drawing more.
- A block opened in the last line has nothing in it yet, and is left out with the empty lines after it.
- The slips in the lines are repaired as always, in the same drawing that closes the blocks.

`source` is what was drawn: the whole lines, repaired and closed.
`ok: false` means that there is nothing to draw yet.
A note or a quoted text that runs over several lines is not closed, and neither is front matter: the diagram waits for the model to close them.

A reply that is still being written ends in such a diagram for as long as the fence of its Mermaid code block is not closed.
`repairMarkdown` takes `unfinished: true` for a text like that.

```ts
const { markdown, diagrams } = await repairMarkdown(replySoFar, { mermaid, unfinished: true });
```

- The diagram the text ends in, if its fence is not closed, is drawn as an unfinished one.
  It stays in `markdown` as it is written so far: what was drawn of it is in `diagrams`.
- Every other diagram is closed, and is repaired as in a finished text.
- Half a closing fence, such as two of its three backticks, is no line of the diagram.
- With `bare`, a diagram without its fence gets the fence that opens it, and none that closes it.

Without `unfinished`, the text is taken to be written to its end: a diagram whose fence is never closed is repaired as a finished one.

`diagramsIn(text)` is the diagrams of a text as they stand in it, not repaired: for each one its `source`, and whether it is `closed`.
Use it to draw the diagrams yourself, such as each with a `streamDiagram` of its own.

````ts
import { diagramsIn } from "mermaid-repair";

diagramsIn("The flow:\n\n```mermaid\nflowchart TD\n\tA --> B\n\tB --> C[Pa");
// [{ source: "flowchart TD\n\tA --> B\n\tB --> C[Pa", closed: false }]
````

- A diagram is closed once its closing fence is written, or once the text goes on below it.
  Only the one a text ends in can be not closed: draw that one as `unfinished` until it is closed or the text is written to its end.
- The `source` of a diagram that is not closed ends with the line end of its last line if that line is written to its end, so `unfinished` tells a whole line from half of one.
- A diagram without its fence is none here: `repairMarkdown` with `bare` gives it one.

A Markdown renderer hides both: it hands on the text of a code block whether the block is closed or not, and may end it with a line end of its own, as react-markdown does.
Passed on as it is, the half line the model is still writing is drawn as a whole one.
Take the source from `diagramsIn`, or drop the last line of such a text before you pass it:

```ts
// Up to the line end before the last one: the line that may still be half written is left out.
const written = text.slice(0, text.lastIndexOf("\n", text.length - 2) + 1);
const repair = await repairDiagram(written, { mermaid, unfinished: true });
```

## What is repaired

Each diff is a diagram as a model wrote it, and as mermaid-repair hands it back.

A flowchart, with a title in its body, and with brackets in the text of a box, on an arrow and in the title of a subgraph:

```diff
+---
+title: "From order to van"
+---
 flowchart TD
-    title: From order to van
-    A[Receive order (web)] --> B{In stock?}
-    B -->|yes (ship today)| C[Pack and ship]
+    A["Receive order (web)"] --> B{"In stock?"}
+    B -->|"yes (ship today)"| C["Pack and ship"]
     B -->|no| D[Email the customer]
-    subgraph Back office (night shift)
+    subgraph "Back office (night shift)"
         C --> E[Load van]
     end
```

A sequence diagram, with a time, a semicolon and a `#` in its messages, and a message that goes on in the next line:

```diff
 sequenceDiagram
-    Ann->>Ben: Closed at 10:30; see the log
-    Ben->>Ann: Reopen ticket #42 please
-    Ann->>Ben: Please check the invoice
-        The total looks wrong.
+    Ann->>Ben: Closed at 10#58;30#59; see the log
+    Ben->>Ann: Reopen ticket #35;42 please
+    Ann->>Ben: Please check the invoice<br>The total looks wrong.
```

A timeline, with a colon in its title's line, in the name of a section and in the times of day:

```diff
 timeline
-    title: Launch day
+    title Launch day
-    section Morning: prepare
-        09:30 : Kickoff
+    section Morning#58; prepare
+        09#58;30 : Kickoff
     section Afternoon
-        13:00 : Review
+        13#58;00 : Review
```

A pie chart, with a title in front matter that has quotes within its quotes, and one with a title written as front matter has it:

```diff
 ---
-title: "The "quiet" months"
+title: "The \"quiet\" months"
 ---
 pie
     "January" : 40
     "February" : 60
```

```diff
-pie title: Budget
+pie title Budget
     "Trains" : 20
     "Hotels" : 10
```

The title in the front matter of any kind is repaired where YAML does not take it, such as `title: Budget: a draft` or `title: 'It's a draft'`.
The colon of `title:` is taken out in the body of a quadrant chart, an XY chart, a timeline, a journey, a Gantt chart, a pie chart, a packet and a treemap, and the quotes around the title with it, where Mermaid would draw them.
A journey has the names of its sections repaired as a timeline has.

An XY chart, with its direction joined to its name and texts that lack their quotes:

```diff
-xychart-beta-horizontal
+xychart-beta horizontal
-    title Sales (2027)
-    x-axis [Q1 (est), Q2, Q3]
-    y-axis Revenue (k$) 0 --> 100
+    title "Sales (2027)"
+    x-axis ["Q1 (est)", "Q2", "Q3"]
+    y-axis "Revenue (k$)" 0 --> 100
     bar [20, 45, 70]
```

A quadrant chart, with a hyphen in its name, a quadrant that has no label and a point whose name lacks its quotes:

```diff
-quadrant-chart
+quadrantChart
     x-axis Low effort --> High effort
     y-axis Low reach --> High reach
     quadrant-1 Do first
-    quadrant-4
-    Blog (weekly): [0.3, 0.6]
+    "Blog (weekly)": [0.3, 0.6]
```

The name of any kind is written as Mermaid writes it where only hyphens and capitals differ, such as `Mindmap` or `sequence-diagram`.
Mermaid refuses a quadrant without a label, and draws it empty when its line is left out.

A mindmap, with brackets in its texts:

```diff
 mindmap
     root((Launch))
-        Budget (2027)
+        Budget #40;2027#41;
         Risks
-            Supplier [late]
+            Supplier #91;late#93;
```

A Gantt chart, with a colon in the name of a task:

```diff
 gantt
     dateFormat YYYY-MM-DD
-    Phase 1: design :a1, 2027-01-04, 5d
+    Phase 1#58; design :a1, 2027-01-04, 5d
     Build :after a1, 10d
```

A treemap, with names that lack their quotes and the total of an entry that its parts add up to:

```diff
 treemap
-    section Budget
-        Travel (2027): 30
-            Trains: 20
-            Hotels: 10
+    "Budget"
+        "Travel (2027)"
+            "Trains": 20
+            "Hotels": 10
```

A Sankey diagram, with spaces around its fields and the total of a node that its flows add up to:

```diff
 sankey-beta
-    "Budget", 30
-    "Budget", "Trains", 20
-    "Budget", "Hotels", 10
+"Budget","Trains",20
+"Budget","Hotels",10
```

A requirement diagram, with a name and a text that lack their quotes, and a relation that names requirements by their ids:

```diff
 requirementDiagram
-    requirement Cost-cap {
+    requirement "Cost-cap" {
         id: 1
-        text: cost <= 30
+        text: "cost <= 30"
     }
     requirement trip {
         id: 2
     }
-    2 - satisfies -> 1
+    trip - satisfies -> "Cost-cap"
```

A packet, with a label that lacks its quotes:

```diff
 packet
-0-15: Source port (UDP)
+0-15: "Source port (UDP)"
```

A block diagram, with a text behind the width of its block and one between the bars of a flowchart's arrow:

```diff
 block
-    a:2 "Pack" b
-    a -->|today| b
+    a["Pack"]:2 b
+    a -- "today" --> b
```

A sequence diagram, with the `break` of a program, and a state diagram, with a hyphen in the name of a state:

```diff
 sequenceDiagram
     loop Every day
         Ann->>Ben: Any news?
-        break
     end
```

```diff
 stateDiagram-v2
+	state "On-call" as On_call
-    Alert --> On-call: page
+    Alert --> On_call: page
```

A class diagram, with a colon in a member:

```diff
 classDiagram
-    Day : 09:30 kickoff
+    Day : 09#58;30 kickoff
```

A kanban board, written with words that Mermaid has in other diagrams and takes for cards here:

```diff
+---
+title: "Launch"
+---
 kanban
-    board
-        title Launch
-        section To do
-            Design | Review (legal)
+	To do
+		Design
+		Review #40;legal#41;
```

A flowchart has its title in front matter alone.
Where there is a title already, the one in the body stays and the diagram is refused, so that neither is lost.
The title of a kanban board is kept in front matter too, though Mermaid shows none with a board.

A total is left out only where the parts add up to it: Mermaid adds them up itself.
Where they add up to something else, the diagram comes back with `ok: false`, as it was given.

Where Mermaid takes no quotes, a character is written as its code, such as `#58;` for a colon, and Mermaid draws the character itself.
Mermaid refuses most of these with an error that names the lines, and only those lines are rewritten.
Where one repair uncovers the next slip, the diagram is drawn again, until it draws or nothing is left to mend.

Some of them Mermaid draws without a word, but not as they were meant: the brackets in a mindmap or a kanban card, the colon in a Gantt task, in a timeline's section or behind the word `title`, the `#` in a message, the bars in a block diagram, the total in a treemap, the ids in a relation, the words of a kanban board.
Lines of that shape are mended before anything is drawn.

What is not repaired:

- What a diagram says, as opposed to how its texts are written: an arrow to nowhere, a keyword Mermaid does not know, a missing `end` in a diagram that is written to its end.
  Such a diagram comes back with `ok: false`, as it was given.
- Other texts of pie charts and journeys, and the texts of diagrams of other kinds, such as ER diagrams.
  They are drawn once and come back as they are, unless `unfinished` closes their blocks.

## License

[Apache-2.0](LICENSE)
