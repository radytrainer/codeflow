# Architecture

CodeFlow is one Next.js application (App Router, TypeScript) with a PostgreSQL database. The learning features are built around a language-neutral engine.

```mermaid
flowchart LR
  FC[Flowchart] <--> IR[Shared program model - IR]
  PY[Python] <--> IR
  JS[JavaScript] <--> IR
  IR --> I[Interpreter]
  I --> D[Visual debugger - browser]
  I --> G[Grading - server]
```

Flowcharts, Python and JavaScript never convert directly to each other. Each one converts to and from the IR, so a new language needs one parser and one generator.

## Folders

| Folder | Responsibility |
| --- | --- |
| `src/engine` | IR, parsers, generators, interpreter, validation, grading. No React, database or network code. |
| `src/features` | Business rules: authentication, learning, missions, submissions, gamification, analytics, AI tutor. |
| `src/lib/server` | Sessions, the API wrapper, settings, rate limits, the server-side Python parser. |
| `src/app` | Pages and API routes. Routes stay thin and call `src/features`. |
| `src/components`, `src/hooks` | User interface. |
| `public/workers` | Web Workers that run student code. |
| `prisma` | Schema, migrations, course content, seed. |

This differs slightly from the structure suggested in the specification. The code-generation and flowchart features live in `src/engine`, because the server and the browser share them. Firebase is one function in the authentication service rather than its own folder.

## Requests and permissions

- Every API route is created by `route()` or `publicRoute()` in `src/lib/server/api.ts`. The wrapper checks the request origin, the session, the role and the Zod schema before the handler runs.
- Every protected page calls `requirePage()`. Layouts alone are not trusted.
- The role is read from PostgreSQL on each request, so a role change or a disabled account takes effect immediately.
- Teachers see only students in their own classes. Administrators see everyone.

## Visitors

The first level of the default course can be played without an account (`src/features/guest`). The server grades the work and stores nothing. Every guest endpoint checks that the item belongs to the first level, so other levels answer with 401. Progress is kept in the browser's local storage. After login the student is asked before it is imported, because school computers are shared, and the server grades it again before giving XP.

Both workspaces are public too (`/workspace`, `/code`). They run in the browser and call no API. Projects are kept in local storage (`src/components/guest/projects.ts`). People with an account are sent to the page that saves in their account, where projects from the browser are listed separately.

## Sign-in

`AUTH_PROVIDER` selects who checks the password:

- `local` (default): salted scrypt hashes in PostgreSQL.
- `firebase`: Firebase Authentication. The server verifies the ID token with Google's public keys and links it to a PostgreSQL user.

Both end with the same signed, HTTP-only cookie, valid for 7 days. Changing a password raises `sessionVersion`, which ends every older session. New accounts are always students.

## Where code runs

| Code | Where | Protection |
| --- | --- | --- |
| Student Python and JavaScript | Web Worker in the student's browser | Time limit. The JavaScript worker cannot make network requests. |
| Visual debugger | Browser, by interpreting the IR | Step limit |
| Grading | Server, by interpreting the IR | Step, size and recursion limits |

The server never executes student source code. For Python it only calls `ast.parse` inside WebAssembly.

## Decisions

- **Grading by interpretation.** It is safe, repeatable and needs no container per submission. The cost is that graded code must use the supported syntax.
- **Correct answers stay on the server.** Quiz answers, hidden tests and solutions are not sent to the browser before the student has earned them.
- **XP is a ledger.** A unique key on user, reason and reference in `xp_events` makes every reward one-time, even with parallel requests.
- **Self-hosted Monaco and Pyodide.** The app works without a CDN and allows a strict content security policy.
- **AI is optional.** Without a key, a built-in tutor that analyses the program answers instead.

## Languages

- The English text is the key: `tr("Hello {name}", { name })`. Components import `useTr` from `#tr`, async server components use `await getTr()`, and course content uses `await getContentTr()`.
- Khmer is in `src/lib/i18n/km`: `ui.ts` (interface), `sentences.ts` (messages from the engine and the server, recognised by their pattern) and `content.ts` (course). A missing text shows English.
- `Continue§button` separates two meanings of one word. The part after `§` is never shown.
- Answers are graded with the English originals. `labels` holds the Khmer text to show.
- `tests/unit/i18n.test.ts` fails when a new text or message has no Khmer version.

