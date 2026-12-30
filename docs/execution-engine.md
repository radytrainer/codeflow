# Execution engine

There are two ways to run a program, for different purposes.

| | Interpreter | Workers |
| --- | --- | --- |
| Runs | IR | Real Python or JavaScript source |
| Used by | Visual debugger, grading, prediction answers | "Run" in the code workspace |
| Where | Browser and server | Browser only |
| Source | `src/engine/interpreters` | `src/features/execution/code-runner.ts`, `public/workers` |

## Interpreter

`interpret(program)` is a JavaScript generator. It performs one action, yields one event and waits, so the caller controls the pace.

An event contains:

- `kind`: `start`, `step`, `branch`, `output`, `input`, `call`, `return`, `end` or `error`
- `nodeId`: the block to highlight, and `handle`: the connection that was followed
- `detail`: one sentence for the history, such as the result of a condition
- `scope` and `vars`: the current function and a copy of its variables
- `output`: text written by this step

When a value is needed, the generator yields `need-input` and continues when it receives the answer.

The visual debugger (`use-program-run.ts`) stores every event. **Previous step** moves back through the stored events. Nothing is run again. Editing the flowchart clears the run, because the recording no longer matches.

### Limits

| Limit | Value |
| --- | --- |
| Steps in the visual debugger | 3,000 |
| Steps while grading | 20,000 |
| Function calls inside each other | 100 |
| Items in an array | 10,000 |
| Characters in a text | 50,000 |

Reaching the step limit is reported as a probable infinite loop, with advice to check the loop condition.

## Workers

- **Python** runs in Pyodide, which is real CPython compiled to WebAssembly. Network functions are removed after it has loaded.
- **JavaScript** runs in a worker whose content security policy blocks all network access.
- **Input:** when a program asks for more input than it has, the run ends, the console asks the student, and the program starts again with all answers so far. Python's random generator starts from a fixed seed, so the repeat behaves the same.
- **Time limit:** 10 seconds for Python and 5 for JavaScript. After that the worker is terminated, which also stops `while True`.

## Grading

1. The server receives the flowchart or source, never a result calculated by the browser.
2. It converts the work to IR and interprets it once per test case, including hidden tests.
3. Output is compared after normalising: `75` equals `75.0`, `True` equals `true`, and extra spaces do not matter.
4. Tests count for 80 % of the score and required blocks for 20 %. Passing needs every test and every required block.
5. Hidden tests show only whether they passed.

Assessments pass at 70 %. Predict missions need every answer right.
