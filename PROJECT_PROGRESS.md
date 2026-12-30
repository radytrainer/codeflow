# Project progress

Last update: 29 December 2026. Phases follow section 22 of [readme.md](readme.md).

| Phase | State | Remark |
| --- | --- | --- |
| 0 Project foundation | Done | |
| 1 UI foundation | Done | Firebase sign-in not tried with a real project |
| 2 Flowchart editor | Done | Includes full screen |
| 3 Shared logic engine | Done | |
| 4 Code editor and parsers | Done | For the documented syntax |
| 5 Execution and debugging | Done | |
| 6 Learning system | Done | 8 levels, 4 modes, assessments |
| 7 Gamification | Done | |
| 8 Teacher management | Done | |
| 9 Quality and deployment | **Partly done** | Docker image and Compose file written but never run |

Optional AI tutor: built, but not tried with a real key. The built-in tutor works.

## Test results

| Check | Result |
| --- | --- |
| TypeScript and ESLint | No problems |
| Unit tests | 95 of 95 passed |
| Integration tests with PostgreSQL | 20 of 20 passed |
| Browser tests on the production build, Google Chrome | 19 of 19 passed |

## Definition of done (section 23)

| Workflow | State | Checked by |
| --- | --- | --- |
| 1 Flowchart to code | Works | `journey.spec.ts`, `engine.test.ts` |
| 2 Code to flowchart | Works | `features.spec.ts`, `engine.test.ts` |
| 3 Visual execution | Works | `journey.spec.ts` |
| 4 Learning missions | Works | `journey.spec.ts`, `app.test.ts` |
| 5 Teacher management | Works | `journey.spec.ts`, `features.spec.ts` |
| 6 Persistence | Works | `journey.spec.ts` |
| 7 Deployment with Docker | **Not verified** | |

## Next steps

1. Run `docker compose up --build` on a computer with Docker and follow [docs/deployment.md](docs/deployment.md) on a test server.
2. Decide between local accounts and Firebase. Test Firebase with a real project if you choose it.
3. If you want AI answers, add a key and try the tutor.
4. Let a teacher read the course texts before students use them.

See [KNOWN_LIMITATIONS.md](KNOWN_LIMITATIONS.md) for the details.
