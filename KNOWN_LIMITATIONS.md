# Known limitations

## Not tested with the real service

- **Docker:** the image and `docker-compose.yml` have never been built or started, because Docker was not running on the development computer. The standalone build used inside the image was tested outside Docker.
- **AWS:** the deployment in `DEPLOY.md` was checked without an AWS account and has never run on a real server.
- **Firebase Authentication:** sign-in was not tried with a real Firebase project. Token verification is tested with locally made keys.
- **AI tutor:** no request was made to the AI provider, because no key was available. The built-in tutor is tested.
- **Browsers:** automated tests use Google Chrome only.

## Conversion between flowcharts and code

- Only the syntax listed in [docs/code-generation.md](docs/code-generation.md) converts. Classes, dictionaries, objects, comprehensions, exceptions, slices, default arguments and imports other than `math` do not. The app reports the line and the reason.
- Comments, blank lines and formatting are lost when code becomes a flowchart and is generated again.
- Code comes back in the generator's style. `x += 1` becomes `x = x + 1`.
- A flowchart must have a structure that code can express. Lines that jump into or out of a branch are rejected with a message. Use loop blocks and Break.
- Functions cannot change variables of the main program.
- Flowcharts have at most 400 blocks and source code at most 20,000 characters.

## Small differences between the languages

The visual debugger and the grader use one set of rules. Real Python and JavaScript differ in some cases:

| Case | Visual debugger | Python | JavaScript |
| --- | --- | --- | --- |
| `10 / 2` | 5 | 5.0 | 5 |
| `-7 % 3` | 2 | 2 | -1 |
| Rounding 2.5 to a whole number | 3 | 2 | 3 |
| `[1] == [1]` | true | True | false |
| An empty array as a condition | false | False | true |
| Adding text and a number | Error | Error | Joins them |

Grading treats `5` and `5.0`, and `True` and `true`, as equal.

## Grading

- Work is graded by interpreting it, so graded code must use the supported syntax even if the program runs correctly in the code workspace.
- `random` is not available in graded work, because tests need the same result every time.

## Execution

- The visual debugger stops after 3,000 steps, and grading after 20,000.
- Python downloads its engine on first use, which takes several seconds. After that the browser keeps it.
- When a program asks for input, it restarts with the earlier answers. Output appears once, but time measurements inside the program are wrong.

## Accounts and operation

- Visitors keep their progress in one browser only. Clearing browser data deletes it. Hints they opened are reported by the browser, so the no-hints bonus relies on honesty there.
- Projects a visitor saves also stay in that one browser, and anyone who uses the same browser can open or delete them. They are copied to an account only when the owner opens and saves them there. The tutor needs a student account.
- With local accounts, password reset links appear only in the server log. There is no email service. Firebase sends real emails.
- `ADMIN_EMAIL` works only with Firebase. With local accounts use `npm run user:admin`.
- Rate limits are kept in memory, per process.
- Lessons and missions are shared. Any teacher can edit or unpublish them, but only the author or an administrator can delete them.
- Streaks and daily goals change at midnight UTC, not in the student's time zone.
- Teacher and administrator pages are in English only.
- The Khmer texts have not been checked by a Khmer-speaking teacher yet.
- Lessons and missions that a teacher writes or changes are shown as written. Only the original course has a Khmer version.
- Program output, code and example inputs stay in English in Khmer mode, because they are compared with the tests. Python's and JavaScript's own error messages are also in English.
- On a phone, blocks can be added and edited, but drawing is more comfortable on a larger screen.
