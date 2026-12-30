# Flowchart engine

Source: `src/engine/flowchart`, `src/engine/ir`, `src/engine/validators`. Editor: `src/components/flowchart`.

## Blocks

| Block | Connects out through | Becomes |
| --- | --- | --- |
| Start, End | `out` / none | Program boundaries |
| Input | `out` | Input into a variable (text, number or integer) |
| Output | `out` | One output with one or more values |
| Process | `out` | Assignment, also to an array item such as `scores[0]` |
| Decision | `true`, `false` | `if`, or `while` when one branch returns to the decision |
| While loop | `body`, `done` | `while` |
| For loop | `body`, `done` | Counting loop or "for each" |
| Function | `body` | Function definition |
| Function call | `out` | Call, with an optional result variable |
| Return | none | `return` |
| Array operation | `out` | append, insert, remove, pop, sort, reverse, set |
| Break, Continue | none | `break`, `continue` |

A stored flowchart is JSON: `version`, `nodes` (id, type, position, data) and `edges` (source, source handle, target). The format is checked by `flowchartSchema` when saved or imported, with at most 400 blocks and 800 connections.

## From flowchart to IR

`flowchartToProgram()` in `to-ir.ts` walks from Start and follows every path once.

1. **Decision:** the converter looks for the first block both branches reach. That is where the branches join, and what lies before it becomes `then` and `else`.
2. **Decision with a branch that returns to it:** this is a loop drawn by hand. It becomes `while`, with the condition negated if the FALSE side repeats.
3. **Loop blocks:** the path from `body` must return to the loop block, and `done` continues after it.
4. **Anything else is reported.** A connection that jumps into or out of a branch has no equivalent in structured code, so the student gets a message on the exact block instead of wrong code.

Then `validateProgram()` checks names, reserved words, variables that never receive a value, function calls and argument counts, and misplaced `break`, `continue` and `return`.

Errors block code generation and execution. Warnings, such as an unreachable block, do not.

## From IR to flowchart

`programToFlowchart()` in `from-ir.ts` creates one block per statement and arranges them: sequences downwards, TRUE and FALSE side by side, loop bodies under their loop with a separate lane for the returning line. **Auto-arrange** uses the same layout, and falls back to simple layers while the flowchart is still invalid.

Statement ids and block ids are the same value. Highlighting depends on this: a block, its line in Python, its line in JavaScript and an execution event all share one id.

## Expressions

Fields accept Python or JavaScript spelling: `and` or `&&`, `not` or `!`, `True` or `true`, `==` or `===`. Text needs quotes. Text with values can be written as `f"Hello {name}"` or `` `Hello ${name}` ``.

Built-in functions: `len int float str abs round min max sum sqrt floor ceil upper lower trim`.

## Editor

- History, selection, clipboard-style duplicate and saving live in `use-flow-document.ts`.
- Adding a block from the list inserts it after the selected block or into the selected line. After a new Decision, the next block goes to the TRUE side.
- **Full screen** (`use-full-screen.ts`) gives the editor the whole monitor. Block properties slide over the canvas, and the view follows the running block.

## Adding a block type

1. Add it to `NODE_TYPES`, `OUTPUTS`, `DEFAULT_DATA` and `NODE_LABELS` in `types.ts`.
2. Convert it in `to-ir.ts` and `from-ir.ts`. If it needs a new statement type, extend `ir/types.ts`, `ir/schema.ts` and `ir/walk.ts`.
3. Handle the statement in both generators and in the interpreter.
4. Add its icon and form in `block-meta.ts` and `properties.tsx`.
5. Add a round-trip test in `tests/unit/engine.test.ts`.
