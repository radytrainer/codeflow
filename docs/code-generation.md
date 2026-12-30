# Code generation and code to flowchart

Source: `src/engine/generators` and `src/engine/parsers`.

## IR to code

`generatePython()` and `generateJavaScript()` return the code and a map from block id to line numbers. The map drives the highlighting between canvas and code.

The generators do more than print:

- **Whole numbers.** Python needs integers for `range()` and indexes. `integerAnalysis()` finds variables that always hold whole numbers, so `int(...)` appears only where it is needed.
- **Declarations.** `declarationPlan()` decides where JavaScript needs `let` or `const`, so a variable set inside a branch can still be used after it.
- **Range ends.** An inclusive loop to 10 becomes `range(1, 11)` in Python and `i <= 10` in JavaScript.
- **Equivalents.** For example `//` becomes `Math.floor(a / b)`, `in` becomes `.includes()`, and `trim()` becomes `.strip()` in Python.

| IR | Python | JavaScript |
| --- | --- | --- |
| Output | `print(a, b)` | `console.log(a, b)` |
| Input, integer | `int(input("Age"))` | `prompt()` with number conversion |
| Decision chain | `if / elif / else` | `if / else if / else` |
| For each | `for x in items:` | `for (const x of items)` |

## Code to IR

- **Python:** Python's own `ast` module, running in Pyodide, creates the syntax tree. `python.ts` converts it to IR.
- **JavaScript:** `@babel/parser` creates the tree. `javascript.ts` converts it.

Neither step runs the code. Unsupported syntax gives a message with the line and column, and usually says what to write instead. The parser continues after a problem, so several problems are shown at once. Source is limited to 20,000 characters.

## Supported syntax

| Feature | Python | JavaScript |
| --- | --- | --- |
| Variables | `x = 1`, `x += 1` | `let`, `const`, `x += 1`, `x++` |
| Input and output | `input()`, `print()` | `prompt()`, `console.log()` |
| Decisions | `if / elif / else` | `if / else if / else` |
| Loops | `while`, `for ... in range()`, `for ... in list` | `while`, counting `for`, `for ... of` |
| Functions | `def` with plain parameters | function declarations |
| Arrays | lists, indexes, `append insert remove pop sort reverse` | arrays, indexes and the matching methods |
| Text | f-strings, `upper lower strip` | template literals, `toUpperCase toLowerCase trim` |
| Maths | `math.sqrt floor ceil`, `abs round min max sum` | the matching `Math` functions |

Not supported: classes, dictionaries and objects, comprehensions, exceptions, imports other than `math`, slices, default or named arguments, assigning several variables at once, format codes such as `{x:.2f}`, and changing a variable inside another expression. [KNOWN_LIMITATIONS.md](../KNOWN_LIMITATIONS.md) has the details.

In the code workspace, unsupported syntax can still be **run**. Only the conversion to a flowchart needs the supported subset.

## How correctness is tested

The unit tests take a set of programs through every direction (flowchart, Python, JavaScript and back) and compare the interpreter's output with real CPython in Pyodide and real JavaScript.
